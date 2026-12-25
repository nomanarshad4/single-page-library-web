<?php
// Logs Read and Download actions (/api/activity.php)

declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/bootstrap.php';

init_api_headers();

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    json_response(['ok' => false, 'error' => 'Method not allowed.'], 405);
}

$body = get_json_body();
$action = strtolower(trim((string) ($body['action'] ?? '')));
$bookId = trim((string) ($body['bookId'] ?? ''));
$details = trim((string) ($body['details'] ?? ''));

if (!in_array($action, ['read', 'download'], true)) {
    json_response(['ok' => false, 'error' => 'Invalid action.'], 400);
}

$conn = get_db();
ensure_database_ready($conn);

$auth = get_authenticated_user();
$userId = $auth ? $auth['id'] : null;

$validBookId = null;
if ($bookId !== '') {
    $chk = $conn->prepare('SELECT `id`, `title` FROM `books` WHERE `id` = ? LIMIT 1');
    $chk->bind_param('s', $bookId);
    $chk->execute();
    $row = $chk->get_result()->fetch_assoc();
    $chk->close();
    if ($row) {
        $validBookId = (string) $row['id'];
        if ($details === '') {
            $details = ucfirst($action) . ' "' . $row['title'] . '"';
        }
    }
}

log_activity($conn, $userId, $validBookId, $action, $details !== '' ? $details : ucfirst($action) . ' event');

json_response(['ok' => true]);
