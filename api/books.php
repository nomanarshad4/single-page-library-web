<?php
// Books API: list, add, edit, and PIN-protected delete (/api/books.php)

declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/bootstrap.php';

init_api_headers();

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$conn = get_db();
ensure_database_ready($conn);

function format_book_row(array $r): array
{
    return [
        'id' => (string) $r['id'],
        'callNo' => (string) $r['call_no'],
        'title' => (string) $r['title'],
        'author' => (string) $r['author'],
        'isbn' => (string) $r['isbn'],
        'category' => (string) $r['category'],
        'year' => (int) $r['year'],
        'publisher' => (string) $r['publisher'],
        'shelf' => (string) $r['shelf'],
        'totalCopies' => (int) $r['total_copies'],
        'availableCopies' => (int) $r['available_copies'],
        'synopsis' => (string) $r['synopsis']
    ];
}

// List all books
if ($method === 'GET') {
    $res = $conn->query(
        'SELECT `id`, `call_no`, `title`, `author`, `isbn`, `category`, `year`, `publisher`, `shelf`, `total_copies`, `available_copies`, `synopsis`
         FROM `books`
         ORDER BY `created_at` ASC, `id` ASC'
    );

    $books = [];
    while ($row = $res->fetch_assoc()) {
        $books[] = format_book_row($row);
    }

    json_response(['ok' => true, 'books' => $books]);
}

// Add a new book
if ($method === 'POST') {
    $body = get_json_body();
    $auth = get_authenticated_user();
    $userId = $auth ? $auth['id'] : null;

    $title = trim((string) ($body['title'] ?? ''));
    $author = trim((string) ($body['author'] ?? ''));
    $isbn = trim((string) ($body['isbn'] ?? ''));
    $callNo = strtoupper(trim((string) ($body['callNo'] ?? '')));
    $category = trim((string) ($body['category'] ?? ''));
    $year = (int) ($body['year'] ?? 0);
    $totalCopies = (int) ($body['totalCopies'] ?? 0);
    $shelf = trim((string) ($body['shelf'] ?? ''));
    $publisher = trim((string) ($body['publisher'] ?? '')) ?: 'LABKAFKA Archive Press';
    $synopsis = trim((string) ($body['synopsis'] ?? ''));

    if (strlen($title) < 2 || strlen($author) < 2 || strlen($isbn) < 10 || strlen($callNo) < 3) {
        json_response(['ok' => false, 'error' => 'Please enter valid title, author, ISBN, and call number.'], 400);
    }
    if ($category === '' || $year < 1450 || $year > 2030 || $totalCopies < 1 || $totalCopies > 50 || strlen($shelf) < 2 || strlen($synopsis) < 10) {
        json_response(['ok' => false, 'error' => 'Please fill in all required book fields.'], 400);
    }

    $dupStmt = $conn->prepare('SELECT `id`, `isbn`, `call_no` FROM `books` WHERE `isbn` = ? OR `call_no` = ? LIMIT 1');
    $dupStmt->bind_param('ss', $isbn, $callNo);
    $dupStmt->execute();
    $dup = $dupStmt->get_result()->fetch_assoc();
    $dupStmt->close();

    if ($dup) {
        $msg = (strcasecmp((string) $dup['isbn'], $isbn) === 0)
            ? 'A book with this ISBN already exists.'
            : 'A book with this Call Number already exists.';
        json_response(['ok' => false, 'error' => $msg], 409);
    }

    $id = 'BK-' . strtoupper(substr(bin2hex(random_bytes(4)), 0, 6));
    $availableCopies = $totalCopies;

    $stmt = $conn->prepare(
        'INSERT INTO `books`
         (`id`, `call_no`, `title`, `author`, `isbn`, `category`, `year`, `publisher`, `shelf`, `total_copies`, `available_copies`, `synopsis`, `created_by_user_id`)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $stmt->bind_param(
        'ssssssissiisi',
        $id,
        $callNo,
        $title,
        $author,
        $isbn,
        $category,
        $year,
        $publisher,
        $shelf,
        $totalCopies,
        $availableCopies,
        $synopsis,
        $userId
    );
    $stmt->execute();
    $stmt->close();

    log_activity($conn, $userId, $id, 'add_book', 'Added "' . $title . '" (' . $callNo . ')');

    json_response([
        'ok' => true,
        'book' => [
            'id' => $id,
            'callNo' => $callNo,
            'title' => $title,
            'author' => $author,
            'isbn' => $isbn,
            'category' => $category,
            'year' => $year,
            'publisher' => $publisher,
            'shelf' => $shelf,
            'totalCopies' => $totalCopies,
            'availableCopies' => $availableCopies,
            'synopsis' => $synopsis
        ]
    ], 201);
}

// Edit an existing book
if ($method === 'PUT') {
    $body = get_json_body();
    $auth = get_authenticated_user();
    $userId = $auth ? $auth['id'] : null;

    $id = trim((string) ($body['id'] ?? ''));
    if ($id === '') {
        json_response(['ok' => false, 'error' => 'Missing book ID.'], 400);
    }

    $curStmt = $conn->prepare('SELECT `total_copies`, `available_copies` FROM `books` WHERE `id` = ? LIMIT 1');
    $curStmt->bind_param('s', $id);
    $curStmt->execute();
    $existing = $curStmt->get_result()->fetch_assoc();
    $curStmt->close();

    if (!$existing) {
        json_response(['ok' => false, 'error' => 'Book not found.'], 404);
    }

    $title = trim((string) ($body['title'] ?? ''));
    $author = trim((string) ($body['author'] ?? ''));
    $isbn = trim((string) ($body['isbn'] ?? ''));
    $callNo = strtoupper(trim((string) ($body['callNo'] ?? '')));
    $category = trim((string) ($body['category'] ?? ''));
    $year = (int) ($body['year'] ?? 0);
    $totalCopies = (int) ($body['totalCopies'] ?? 0);
    $shelf = trim((string) ($body['shelf'] ?? ''));
    $publisher = trim((string) ($body['publisher'] ?? '')) ?: 'LABKAFKA Archive Press';
    $synopsis = trim((string) ($body['synopsis'] ?? ''));

    if (strlen($title) < 2 || strlen($author) < 2 || strlen($isbn) < 10 || strlen($callNo) < 3 || $totalCopies < 1 || $totalCopies > 50) {
        json_response(['ok' => false, 'error' => 'Invalid book fields.'], 400);
    }

    $dupStmt = $conn->prepare('SELECT `id` FROM `books` WHERE (`isbn` = ? OR `call_no` = ?) AND `id` <> ? LIMIT 1');
    $dupStmt->bind_param('sss', $isbn, $callNo, $id);
    $dupStmt->execute();
    $dup = $dupStmt->get_result()->fetch_assoc();
    $dupStmt->close();

    if ($dup) {
        json_response(['ok' => false, 'error' => 'Another book already uses this ISBN or Call Number.'], 409);
    }

    $diff = $totalCopies - (int) $existing['total_copies'];
    $availableCopies = max(0, min($totalCopies, (int) $existing['available_copies'] + $diff));

    $stmt = $conn->prepare(
        'UPDATE `books`
         SET `call_no` = ?, `title` = ?, `author` = ?, `isbn` = ?, `category` = ?, `year` = ?,
             `publisher` = ?, `shelf` = ?, `total_copies` = ?, `available_copies` = ?, `synopsis` = ?
         WHERE `id` = ?'
    );
    $stmt->bind_param(
        'sssssissiiss',
        $callNo,
        $title,
        $author,
        $isbn,
        $category,
        $year,
        $publisher,
        $shelf,
        $totalCopies,
        $availableCopies,
        $synopsis,
        $id
    );
    $stmt->execute();
    $stmt->close();

    log_activity($conn, $userId, $id, 'edit_book', 'Updated "' . $title . '" (' . $callNo . ')');

    json_response([
        'ok' => true,
        'book' => [
            'id' => $id,
            'callNo' => $callNo,
            'title' => $title,
            'author' => $author,
            'isbn' => $isbn,
            'category' => $category,
            'year' => $year,
            'publisher' => $publisher,
            'shelf' => $shelf,
            'totalCopies' => $totalCopies,
            'availableCopies' => $availableCopies,
            'synopsis' => $synopsis
        ]
    ]);
}

// Delete a book (checks PIN first)
if ($method === 'DELETE') {
    $body = get_json_body();
    $auth = get_authenticated_user();
    $userId = $auth ? $auth['id'] : null;

    $id = trim((string) ($body['id'] ?? ($_GET['id'] ?? '')));
    $pin = trim((string) ($body['pin'] ?? ''));

    if ($id === '') {
        json_response(['ok' => false, 'error' => 'Missing book ID.'], 400);
    }

    if (!verify_librarian_pin($pin)) {
        json_response(['ok' => false, 'error' => 'Wrong Librarian PIN.'], 403);
    }

    $bookStmt = $conn->prepare('SELECT `title`, `call_no` FROM `books` WHERE `id` = ? LIMIT 1');
    $bookStmt->bind_param('s', $id);
    $bookStmt->execute();
    $bookRow = $bookStmt->get_result()->fetch_assoc();
    $bookStmt->close();

    if (!$bookRow) {
        json_response(['ok' => false, 'error' => 'Book not found.'], 404);
    }

    $loanStmt = $conn->prepare("SELECT COUNT(*) AS cnt FROM `loans` WHERE `book_id` = ? AND `status` = 'Active'");
    $loanStmt->bind_param('s', $id);
    $loanStmt->execute();
    $loanRow = $loanStmt->get_result()->fetch_assoc();
    $loanStmt->close();

    if ((int) ($loanRow['cnt'] ?? 0) > 0) {
        json_response(['ok' => false, 'error' => 'Cannot delete while copies are still borrowed.'], 409);
    }

    log_activity($conn, $userId, $id, 'delete_book', 'Deleted "' . $bookRow['title'] . '" (' . $bookRow['call_no'] . ')');

    $delStmt = $conn->prepare('DELETE FROM `books` WHERE `id` = ?');
    $delStmt->bind_param('s', $id);
    $delStmt->execute();
    $delStmt->close();

    json_response(['ok' => true, 'deletedId' => $id]);
}

json_response(['ok' => false, 'error' => 'Method not allowed.'], 405);
