<?php
// Core config: loads .env, connects to MySQL, and handles auth tokens + logs

declare(strict_types=1);

// Load settings from .env file (without overriding server env vars)
function load_env_file(string $path): void
{
    if (!is_readable($path)) {
        return;
    }

    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if ($lines === false) {
        return;
    }

    foreach ($lines as $line) {
        $trimmed = trim($line);
        if ($trimmed === '' || str_starts_with($trimmed, '#')) {
            continue;
        }
        $pos = strpos($trimmed, '=');
        if ($pos === false) {
            continue;
        }
        $key = trim(substr($trimmed, 0, $pos));
        $val = trim(substr($trimmed, $pos + 1));

        if (
            (str_starts_with($val, '"') && str_ends_with($val, '"')) ||
            (str_starts_with($val, "'") && str_ends_with($val, "'"))
        ) {
            $val = substr($val, 1, -1);
        }

        if ($key !== '' && getenv($key) === false) {
            putenv($key . '=' . $val);
            $_ENV[$key] = $val;
        }
    }
}

load_env_file(dirname(__DIR__) . DIRECTORY_SEPARATOR . '.env');

function env_val(string $key, string $default = ''): string
{
    $val = getenv($key);
    return ($val === false || $val === '') ? $default : (string) $val;
}

// JSON, security, and CORS headers
function init_api_headers(): void
{
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    header('Cache-Control: no-store');

    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $allowed = array_filter(array_map('trim', explode(',', env_val('ALLOWED_ORIGIN', 'https://labkafka-library.vercel.app'))));

    if ($origin !== '' && in_array($origin, $allowed, true)) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
        header('Access-Control-Allow-Credentials: true');
        header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type, Authorization');
    }

    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
}

function json_response(array $payload, int $status = 200): never
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function get_json_body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

// Connect to MySQL using mysqli (supports SSL for cloud databases)
function get_db(): mysqli
{
    static $conn = null;
    if ($conn instanceof mysqli) {
        return $conn;
    }

    mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

    $host = env_val('DB_HOST', '127.0.0.1');
    $port = (int) env_val('DB_PORT', '3306');
    $name = env_val('DB_NAME', 'labkafka_library');
    $user = env_val('DB_USER', 'root');
    $pass = env_val('DB_PASS', '');
    $useSsl = strtolower(env_val('DB_SSL', 'false')) === 'true';
    $sslCa = env_val('DB_SSL_CA', '/etc/ssl/certs/ca-certificates.crt');

    try {
        $conn = mysqli_init();
        if (!$conn) {
            throw new RuntimeException('mysqli_init failed');
        }

        $conn->options(MYSQLI_OPT_CONNECT_TIMEOUT, 10);

        $flags = 0;
        if ($useSsl) {
            $caPath = ($sslCa !== '' && is_readable($sslCa)) ? $sslCa : null;
            $conn->ssl_set(null, null, $caPath, null, null);
            $flags = MYSQLI_CLIENT_SSL;
        }

        $conn->real_connect($host, $user, $pass, $name, $port, null, $flags);
        $conn->set_charset('utf8mb4');
        return $conn;
    } catch (Throwable $e) {
        error_log('DB error: ' . $e->getMessage());
        $isDev = env_val('APP_ENV', 'production') === 'development';
        json_response([
            'ok' => false,
            'error' => $isDev ? ('Database error: ' . $e->getMessage()) : 'Database connection unavailable.'
        ], 503);
    }
}

// Auth token helpers (HMAC-SHA256)
function base64url_encode(string $data): string
{
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function base64url_decode(string $data): string
{
    $pad = strlen($data) % 4;
    if ($pad > 0) {
        $data .= str_repeat('=', 4 - $pad);
    }
    $decoded = base64_decode(strtr($data, '-_', '+/'), true);
    return $decoded === false ? '' : $decoded;
}

function get_app_secret(): string
{
    $secret = env_val('APP_SECRET', '');
    if (strlen($secret) < 16) {
        error_log('APP_SECRET is missing or too short.');
        json_response(['ok' => false, 'error' => 'Server auth setup error.'], 500);
    }
    return $secret;
}

function create_auth_token(array $user): string
{
    $payload = [
        'uid' => (int) $user['id'],
        'email' => (string) $user['email'],
        'name' => (string) $user['name'],
        'iat' => time(),
        'exp' => time() + (7 * 86400)
    ];
    $encoded = base64url_encode((string) json_encode($payload, JSON_UNESCAPED_SLASHES));
    $sig = base64url_encode(hash_hmac('sha256', $encoded, get_app_secret(), true));
    return $encoded . '.' . $sig;
}

function extract_bearer_token(): ?string
{
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if ($header === '' && function_exists('getallheaders')) {
        $headers = getallheaders();
        if (is_array($headers)) {
            foreach ($headers as $k => $v) {
                if (strtolower((string) $k) === 'authorization') {
                    $header = (string) $v;
                    break;
                }
            }
        }
    }

    if (preg_match('/^Bearer\s+(.+)$/i', trim($header), $m)) {
        return trim($m[1]);
    }
    return null;
}

function get_authenticated_user(): ?array
{
    $token = extract_bearer_token();
    if ($token === null || !str_contains($token, '.')) {
        return null;
    }

    [$encoded, $sig] = explode('.', $token, 2);
    $expected = base64url_encode(hash_hmac('sha256', $encoded, get_app_secret(), true));
    if (!hash_equals($expected, $sig)) {
        return null;
    }

    $data = json_decode(base64url_decode($encoded), true);
    if (!is_array($data) || empty($data['uid']) || empty($data['exp']) || time() > (int) $data['exp']) {
        return null;
    }

    return [
        'id' => (int) $data['uid'],
        'email' => (string) ($data['email'] ?? ''),
        'name' => (string) ($data['name'] ?? '')
    ];
}

function require_auth(): array
{
    $user = get_authenticated_user();
    if ($user === null) {
        json_response(['ok' => false, 'error' => 'Please sign in with Google first.'], 401);
    }
    return $user;
}

// Check librarian PIN against hash in .env
function verify_librarian_pin(string $pin): bool
{
    $pin = trim($pin);
    $storedHash = env_val('LIBRARIAN_PIN_HASH', '');
    if ($pin === '' || $storedHash === '') {
        return false;
    }

    if (str_starts_with($storedHash, '$2') || str_starts_with($storedHash, '$argon2')) {
        return password_verify($pin, $storedHash);
    }

    if (str_starts_with($storedHash, 'sha256:')) {
        $parts = explode(':', $storedHash, 3);
        if (count($parts) === 3) {
            return hash_equals($parts[2], hash('sha256', $parts[1] . ':' . $pin));
        }
    }

    return false;
}

// Hash IP address for privacy before logging
function hash_client_ip(): string
{
    $forwarded = $_SERVER['HTTP_X_FORWARDED_FOR'] ?? '';
    $ip = $forwarded !== '' ? trim(explode(',', $forwarded)[0]) : ($_SERVER['REMOTE_ADDR'] ?? 'unknown');
    $salt = env_val('APP_SECRET', 'labkafka-salt');
    return hash('sha256', $ip . '|' . $salt);
}

// Save user action into activity_logs table
function log_activity(mysqli $conn, ?int $userId, ?string $bookId, string $action, ?string $details = null): void
{
    try {
        $ipHash = hash_client_ip();
        $safeDetails = $details !== null ? mb_substr($details, 0, 500) : null;
        $stmt = $conn->prepare(
            'INSERT INTO `activity_logs` (`user_id`, `book_id`, `action`, `details`, `ip_hash`) VALUES (?, ?, ?, ?, ?)'
        );
        $stmt->bind_param('issss', $userId, $bookId, $action, $safeDetails, $ipHash);
        $stmt->execute();
        $stmt->close();
    } catch (Throwable $e) {
        error_log('Activity log error: ' . $e->getMessage());
    }
}

// Simple HTTPS GET helper for checking Google tokens
function http_get_json(string $url, array $headers = []): ?array
{
    $headerLines = array_merge(['Accept: application/json'], $headers);
    $ctx = stream_context_create([
        'http' => [
            'method' => 'GET',
            'header' => implode("\r\n", $headerLines) . "\r\n",
            'timeout' => 8,
            'ignore_errors' => true
        ],
        'ssl' => [
            'verify_peer' => true,
            'verify_peer_name' => true
        ]
    ]);

    $raw = @file_get_contents($url, false, $ctx);
    if ($raw === false) {
        return null;
    }

    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : null;
}
