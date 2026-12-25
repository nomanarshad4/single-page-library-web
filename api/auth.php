<?php
// Google login, current user check, and logout (/api/auth.php)

declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/bootstrap.php';

init_api_headers();

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$action = strtolower(trim((string) ($_GET['action'] ?? '')));

$conn = get_db();
ensure_database_ready($conn);

// Sign in with Google token
if ($method === 'POST' && $action === 'google') {
    $body = get_json_body();
    $accessToken = trim((string) ($body['access_token'] ?? ''));
    $credential = trim((string) ($body['credential'] ?? ''));

    $googleSub = '';
    $email = '';
    $name = '';
    $picture = '';

    if ($accessToken !== '') {
        $profile = http_get_json('https://www.googleapis.com/oauth2/v3/userinfo', [
            'Authorization: Bearer ' . $accessToken
        ]);
        if (!$profile || empty($profile['email']) || empty($profile['sub'])) {
            json_response(['ok' => false, 'error' => 'Invalid or expired Google token.'], 401);
        }
        $googleSub = (string) $profile['sub'];
        $email = strtolower(trim((string) $profile['email']));
        $name = trim((string) ($profile['name'] ?? explode('@', $email)[0]));
        $picture = trim((string) ($profile['picture'] ?? ''));
    } elseif ($credential !== '') {
        $info = http_get_json('https://oauth2.googleapis.com/tokeninfo?id_token=' . urlencode($credential));
        $expectedClientId = env_val('GOOGLE_CLIENT_ID', '');
        if (
            !$info ||
            empty($info['email']) ||
            empty($info['sub']) ||
            ($expectedClientId !== '' && ($info['aud'] ?? '') !== $expectedClientId)
        ) {
            json_response(['ok' => false, 'error' => 'Invalid Google ID token.'], 401);
        }
        $googleSub = (string) $info['sub'];
        $email = strtolower(trim((string) $info['email']));
        $name = trim((string) ($info['name'] ?? explode('@', $email)[0]));
        $picture = trim((string) ($info['picture'] ?? ''));
    } else {
        json_response(['ok' => false, 'error' => 'Missing Google token.'], 400);
    }

    // Save or update user in database
    $stmt = $conn->prepare(
        'INSERT INTO `users` (`google_sub`, `email`, `name`, `picture_url`, `last_login_at`)
         VALUES (?, ?, ?, ?, NOW())
         ON DUPLICATE KEY UPDATE
           `email` = VALUES(`email`),
           `name` = VALUES(`name`),
           `picture_url` = VALUES(`picture_url`),
           `last_login_at` = NOW()'
    );
    $stmt->bind_param('ssss', $googleSub, $email, $name, $picture);
    $stmt->execute();
    $stmt->close();

    $sel = $conn->prepare('SELECT `id`, `email`, `name`, `picture_url` FROM `users` WHERE `google_sub` = ? LIMIT 1');
    $sel->bind_param('s', $googleSub);
    $sel->execute();
    $userRow = $sel->get_result()->fetch_assoc();
    $sel->close();

    if (!$userRow) {
        json_response(['ok' => false, 'error' => 'Could not load user profile.'], 500);
    }

    $user = [
        'id' => (int) $userRow['id'],
        'name' => (string) $userRow['name'],
        'email' => (string) $userRow['email'],
        'picture' => (string) ($userRow['picture_url'] ?? ''),
        'provider' => 'google'
    ];

    $token = create_auth_token($user);
    log_activity($conn, $user['id'], null, 'login', 'Google sign-in (' . $user['email'] . ')');

    json_response([
        'ok' => true,
        'user' => $user,
        'token' => $token
    ]);
}

// Get current signed-in user
if ($method === 'GET' && $action === 'me') {
    $auth = require_auth();
    $stmt = $conn->prepare('SELECT `id`, `email`, `name`, `picture_url` FROM `users` WHERE `id` = ? LIMIT 1');
    $stmt->bind_param('i', $auth['id']);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$row) {
        json_response(['ok' => false, 'error' => 'User account not found.'], 401);
    }

    json_response([
        'ok' => true,
        'user' => [
            'id' => (int) $row['id'],
            'name' => (string) $row['name'],
            'email' => (string) $row['email'],
            'picture' => (string) ($row['picture_url'] ?? ''),
            'provider' => 'google'
        ]
    ]);
}

// Log out user
if ($method === 'POST' && $action === 'logout') {
    $auth = get_authenticated_user();
    if ($auth !== null) {
        log_activity($conn, $auth['id'], null, 'logout', 'User signed out');
    }
    json_response(['ok' => true]);
}

json_response(['ok' => false, 'error' => 'Unknown auth action.'], 404);
