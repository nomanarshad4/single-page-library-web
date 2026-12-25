<?php
// Creates tables if they do not exist yet and loads the 47 starter books once

declare(strict_types=1);

function ensure_database_ready(mysqli $conn): void
{
    static $ready = false;
    if ($ready) {
        return;
    }

    $conn->query(
        "CREATE TABLE IF NOT EXISTS `users` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
            `google_sub` VARCHAR(128) NOT NULL,
            `email` VARCHAR(255) NOT NULL,
            `name` VARCHAR(255) NOT NULL,
            `picture_url` VARCHAR(1024) DEFAULT NULL,
            `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            `last_login_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (`id`),
            UNIQUE KEY `uq_users_google_sub` (`google_sub`),
            UNIQUE KEY `uq_users_email` (`email`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    );

    $conn->query(
        "CREATE TABLE IF NOT EXISTS `books` (
            `id` VARCHAR(32) NOT NULL,
            `call_no` VARCHAR(64) NOT NULL,
            `title` VARCHAR(255) NOT NULL,
            `author` VARCHAR(255) NOT NULL,
            `isbn` VARCHAR(32) NOT NULL,
            `category` VARCHAR(80) NOT NULL,
            `year` SMALLINT UNSIGNED NOT NULL,
            `publisher` VARCHAR(255) NOT NULL DEFAULT 'LABKAFKA Archive Press',
            `shelf` VARCHAR(80) NOT NULL,
            `total_copies` SMALLINT UNSIGNED NOT NULL DEFAULT 1,
            `available_copies` SMALLINT UNSIGNED NOT NULL DEFAULT 1,
            `synopsis` TEXT NOT NULL,
            `created_by_user_id` INT UNSIGNED DEFAULT NULL,
            `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (`id`),
            UNIQUE KEY `uq_books_call_no` (`call_no`),
            UNIQUE KEY `uq_books_isbn` (`isbn`),
            KEY `idx_books_category` (`category`),
            CONSTRAINT `fk_books_created_by` FOREIGN KEY (`created_by_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    );

    $conn->query(
        "CREATE TABLE IF NOT EXISTS `loans` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
            `user_id` INT UNSIGNED NOT NULL,
            `book_id` VARCHAR(32) NOT NULL,
            `borrowed_on` DATE NOT NULL,
            `due_date` DATE NOT NULL,
            `returned_on` DATE DEFAULT NULL,
            `status` ENUM('Active', 'Returned') NOT NULL DEFAULT 'Active',
            `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (`id`),
            KEY `idx_loans_user_status` (`user_id`, `status`),
            KEY `idx_loans_book_status` (`book_id`, `status`),
            CONSTRAINT `fk_loans_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_loans_book` FOREIGN KEY (`book_id`) REFERENCES `books` (`id`) ON DELETE RESTRICT
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    );

    $conn->query(
        "CREATE TABLE IF NOT EXISTS `activity_logs` (
            `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            `user_id` INT UNSIGNED DEFAULT NULL,
            `book_id` VARCHAR(32) DEFAULT NULL,
            `action` ENUM('login', 'logout', 'read', 'download', 'borrow', 'return', 'add_book', 'edit_book', 'delete_book') NOT NULL,
            `details` VARCHAR(512) DEFAULT NULL,
            `ip_hash` CHAR(64) DEFAULT NULL,
            `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (`id`),
            KEY `idx_activity_user` (`user_id`, `created_at`),
            KEY `idx_activity_action` (`action`, `created_at`),
            CONSTRAINT `fk_activity_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
            CONSTRAINT `fk_activity_book` FOREIGN KEY (`book_id`) REFERENCES `books` (`id`) ON DELETE SET NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    );

    // Seed starter books if books table is empty
    $countRes = $conn->query('SELECT COUNT(*) AS cnt FROM `books`');
    $row = $countRes ? $countRes->fetch_assoc() : null;
    if ((int) ($row['cnt'] ?? 0) === 0) {
        $seedPath = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'database' . DIRECTORY_SEPARATOR . 'seed_books.json';
        if (is_readable($seedPath)) {
            $books = json_decode((string) file_get_contents($seedPath), true);
            if (is_array($books) && count($books) > 0) {
                $stmt = $conn->prepare(
                    'INSERT IGNORE INTO `books`
                     (`id`, `call_no`, `title`, `author`, `isbn`, `category`, `year`, `publisher`, `shelf`, `total_copies`, `available_copies`, `synopsis`)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
                );
                foreach ($books as $b) {
                    $id = (string) ($b['id'] ?? '');
                    $callNo = (string) ($b['callNo'] ?? '');
                    $title = (string) ($b['title'] ?? '');
                    $author = (string) ($b['author'] ?? '');
                    $isbn = (string) ($b['isbn'] ?? '');
                    $category = (string) ($b['category'] ?? '');
                    $year = (int) ($b['year'] ?? 2000);
                    $publisher = (string) ($b['publisher'] ?? 'LABKAFKA Archive Press');
                    $shelf = (string) ($b['shelf'] ?? 'Bay A-01');
                    $total = (int) ($b['totalCopies'] ?? 1);
                    $avail = (int) ($b['availableCopies'] ?? 1);
                    $synopsis = (string) ($b['synopsis'] ?? '');

                    $stmt->bind_param(
                        'ssssssissiis',
                        $id,
                        $callNo,
                        $title,
                        $author,
                        $isbn,
                        $category,
                        $year,
                        $publisher,
                        $shelf,
                        $total,
                        $avail,
                        $synopsis
                    );
                    $stmt->execute();
                }
                $stmt->close();
            }
        }
    }

    $ready = true;
}
