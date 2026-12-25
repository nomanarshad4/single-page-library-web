<?php
// Loans API: list My Books, borrow cart books, and return books (/api/loans.php)

declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/bootstrap.php';

init_api_headers();

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$conn = get_db();
ensure_database_ready($conn);

// Get current user's active borrowed books
if ($method === 'GET') {
    $user = require_auth();
    $stmt = $conn->prepare(
        "SELECT l.`id` AS loan_id, l.`book_id`, l.`borrowed_on`, l.`due_date`, l.`returned_on`, l.`status`,
                b.`title`, b.`author`, b.`call_no`, b.`isbn`
         FROM `loans` l
         INNER JOIN `books` b ON b.`id` = l.`book_id`
         WHERE l.`user_id` = ? AND l.`status` = 'Active'
         ORDER BY l.`created_at` DESC"
    );
    $stmt->bind_param('i', $user['id']);
    $stmt->execute();
    $res = $stmt->get_result();

    $loans = [];
    while ($row = $res->fetch_assoc()) {
        $loans[] = [
            'loanId' => (int) $row['loan_id'],
            'bookId' => (string) $row['book_id'],
            'borrowedOn' => (string) $row['borrowed_on'],
            'dueDate' => (string) $row['due_date'],
            'status' => (string) $row['status'],
            'title' => (string) $row['title'],
            'author' => (string) $row['author'],
            'callNo' => (string) $row['call_no'],
            'isbn' => (string) $row['isbn']
        ];
    }
    $stmt->close();

    json_response(['ok' => true, 'loans' => $loans]);
}

// Borrow books from cart
if ($method === 'POST') {
    $user = require_auth();
    $body = get_json_body();
    $bookIds = $body['bookIds'] ?? [];

    if (!is_array($bookIds) || count($bookIds) === 0 || count($bookIds) > 4) {
        json_response(['ok' => false, 'error' => 'Select between 1 and 4 books to borrow.'], 400);
    }

    $uniqueIds = array_values(array_unique(array_map(static fn($x) => trim((string) $x), $bookIds)));
    $borrowedOn = date('Y-m-d');
    $dueDate = date('Y-m-d', strtotime('+14 days'));
    $createdLoans = [];

    try {
        $conn->begin_transaction();

        $dupCheck = $conn->prepare(
            "SELECT `id` FROM `loans` WHERE `user_id` = ? AND `book_id` = ? AND `status` = 'Active' LIMIT 1"
        );
        $decStock = $conn->prepare(
            'UPDATE `books` SET `available_copies` = `available_copies` - 1 WHERE `id` = ? AND `available_copies` > 0'
        );
        $insLoan = $conn->prepare(
            "INSERT INTO `loans` (`user_id`, `book_id`, `borrowed_on`, `due_date`, `status`)
             VALUES (?, ?, ?, ?, 'Active')"
        );

        foreach ($uniqueIds as $bookId) {
            if ($bookId === '') {
                continue;
            }

            $dupCheck->bind_param('is', $user['id'], $bookId);
            $dupCheck->execute();
            if ($dupCheck->get_result()->fetch_assoc()) {
                continue;
            }

            $decStock->bind_param('s', $bookId);
            $decStock->execute();
            if ($decStock->affected_rows === 0) {
                continue;
            }

            $insLoan->bind_param('isss', $user['id'], $bookId, $borrowedOn, $dueDate);
            $insLoan->execute();
            $loanId = (int) $conn->insert_id;

            $createdLoans[] = [
                'loanId' => $loanId,
                'bookId' => $bookId,
                'borrowedOn' => $borrowedOn,
                'dueDate' => $dueDate,
                'status' => 'Active'
            ];

            log_activity($conn, $user['id'], $bookId, 'borrow', 'Borrowed book (Loan #' . $loanId . ', due ' . $dueDate . ')');
        }

        $dupCheck->close();
        $decStock->close();
        $insLoan->close();

        $conn->commit();
        json_response(['ok' => true, 'loans' => $createdLoans], 201);
    } catch (Throwable $e) {
        $conn->rollback();
        error_log('Checkout error: ' . $e->getMessage());
        json_response(['ok' => false, 'error' => 'Checkout failed. Please try again.'], 500);
    }
}

// Return a borrowed book
if ($method === 'PATCH') {
    $user = require_auth();
    $body = get_json_body();
    $loanId = (int) ($body['loanId'] ?? 0);
    $bookId = trim((string) ($body['bookId'] ?? ''));

    if ($loanId <= 0 && $bookId === '') {
        json_response(['ok' => false, 'error' => 'Missing loanId or bookId.'], 400);
    }

    try {
        $conn->begin_transaction();

        if ($loanId > 0) {
            $find = $conn->prepare(
                "SELECT `id`, `book_id`, `due_date` FROM `loans` WHERE `id` = ? AND `user_id` = ? AND `status` = 'Active' LIMIT 1"
            );
            $find->bind_param('ii', $loanId, $user['id']);
        } else {
            $find = $conn->prepare(
                "SELECT `id`, `book_id`, `due_date` FROM `loans` WHERE `book_id` = ? AND `user_id` = ? AND `status` = 'Active' ORDER BY `created_at` DESC LIMIT 1"
            );
            $find->bind_param('si', $bookId, $user['id']);
        }

        $find->execute();
        $row = $find->get_result()->fetch_assoc();
        $find->close();

        if (!$row) {
            $conn->rollback();
            json_response(['ok' => false, 'error' => 'Active loan not found.'], 404);
        }

        $resolvedLoanId = (int) $row['id'];
        $resolvedBookId = (string) $row['book_id'];
        $dueTs = strtotime((string) $row['due_date']);
        $todayTs = strtotime(date('Y-m-d'));
        $lateDays = ($dueTs !== false && $todayTs > $dueTs) ? (int) floor(($todayTs - $dueTs) / 86400) : 0;
        $fineAmount = $lateDays > 0 ? 500 : 0;

        $updLoan = $conn->prepare("UPDATE `loans` SET `status` = 'Returned', `returned_on` = CURDATE() WHERE `id` = ?");
        $updLoan->bind_param('i', $resolvedLoanId);
        $updLoan->execute();
        $updLoan->close();

        $incStock = $conn->prepare(
            'UPDATE `books` SET `available_copies` = LEAST(`total_copies`, `available_copies` + 1) WHERE `id` = ?'
        );
        $incStock->bind_param('s', $resolvedBookId);
        $incStock->execute();
        $incStock->close();

        $logNote = 'Returned book (Loan #' . $resolvedLoanId . ($fineAmount > 0 ? ', Rs. ' . $fineAmount . ' late fine' : '') . ')';
        log_activity($conn, $user['id'], $resolvedBookId, 'return', $logNote);

        $conn->commit();
        json_response([
            'ok' => true,
            'loanId' => $resolvedLoanId,
            'bookId' => $resolvedBookId,
            'lateDays' => $lateDays,
            'fineAmount' => $fineAmount
        ]);
    } catch (Throwable $e) {
        $conn->rollback();
        error_log('Return error: ' . $e->getMessage());
        json_response(['ok' => false, 'error' => 'Could not return book.'], 500);
    }
}

json_response(['ok' => false, 'error' => 'Method not allowed.'], 405);
