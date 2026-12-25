<?php
// Simple health check for server and database status (GET /api/health.php)

declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/bootstrap.php';

init_api_headers();

$conn = get_db();
ensure_database_ready($conn);

$res = $conn->query('SELECT COUNT(*) AS cnt FROM `books`');
$row = $res ? $res->fetch_assoc() : null;

json_response([
    'ok' => true,
    'status' => 'healthy',
    'database' => 'connected',
    'books_count' => (int) ($row['cnt'] ?? 0)
]);
