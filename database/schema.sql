-- LABKAFKA Library MySQL tables and 47 starter books

CREATE DATABASE IF NOT EXISTS `labkafka_library`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `labkafka_library`;

-- 1. Users (Google OAuth Sign-In Profiles)
CREATE TABLE IF NOT EXISTS `users` (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Books (Library Catalog)
CREATE TABLE IF NOT EXISTS `books` (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Loans (Borrowed Books / My Books)
CREATE TABLE IF NOT EXISTS `loans` (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Activity Logs (Login, Logout, Read, Download, Borrow, Return, Add/Edit/Delete)
CREATE TABLE IF NOT EXISTS `activity_logs` (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed All 47 Catalog Books
INSERT IGNORE INTO `books`
  (`id`, `call_no`, `title`, `author`, `isbn`, `category`, `year`, `publisher`, `shelf`, `total_copies`, `available_copies`, `synopsis`)
VALUES
  ('BK-101', 'LK-CS-01', 'Introduction to Algorithms (CLRS)', 'Cormen, Leiserson, Rivest & Stein', '978-0-2620-3384-8', 'Computer Science', 2009, 'MIT Press', 'Bay C-01', 4, 3, 'The comprehensive reference on data structures, graph algorithms, dynamic programming, and computational complexity.'),
  ('BK-102', 'LK-CS-02', 'Clean Code', 'Robert C. Martin', '978-0-1323-5088-4', 'Computer Science', 2008, 'Prentice Hall', 'Bay C-02', 3, 1, 'A handbook of agile software craftsmanship covering readable naming, modular functions, and maintainable code.'),
  ('BK-103', 'LK-CS-03', 'Design Patterns (Gang of Four)', 'Gamma, Helm, Johnson & Vlissides', '978-0-2016-3361-0', 'Computer Science', 1994, 'Addison-Wesley', 'Bay C-03', 3, 3, 'Foundational catalog of 23 creational, structural, and behavioral object-oriented software design patterns.'),
  ('BK-104', 'LK-CS-04', 'Structure & Interpretation of Computer Programs', 'Harold Abelson & Gerald Jay Sussman', '978-0-2625-1087-5', 'Computer Science', 1996, 'MIT Press', 'Bay C-04', 2, 2, 'MITâ€™s celebrated treatise on abstraction, recursion, interpreters, and metalinguistic computation.'),
  ('BK-105', 'LK-CS-05', 'Designing Data-Intensive Applications', 'Martin Kleppmann', '978-1-4493-7332-0', 'Computer Science', 2017, 'O\'Reilly Media', 'Bay C-05', 4, 4, 'The big ideas behind reliable, scalable, and maintainable distributed data systems and storage engines.'),
  ('BK-106', 'LK-CS-06', 'The Pragmatic Programmer', 'David Thomas & Andrew Hunt', '978-0-1359-5705-9', 'Computer Science', 2019, 'Addison-Wesley', 'Bay C-06', 3, 3, 'Timeless software engineering wisdom on orthogonality, tracer bullets, automation, and craft.'),
  ('BK-201', 'LK-DES-01', 'The Design of Everyday Things', 'Don Norman', '978-0-4650-5065-9', 'Design', 2013, 'Basic Books', 'Bay D-01', 2, 0, 'Landmark study of human-centered affordances, signifiers, conceptual models, and intuitive product usability.'),
  ('BK-202', 'LK-DES-02', 'Thinking with Type', 'Ellen Lupton', '978-1-5689-8969-3', 'Design', 2010, 'Princeton Architectural Press', 'Bay D-02', 3, 2, 'Essential visual guide to typographic hierarchy, grid proportions, letterforms, and editorial composition.'),
  ('BK-203', 'LK-DES-03', 'Grid Systems in Graphic Design', 'Josef Müller-Brockmann', '978-3-7212-0145-1', 'Design', 1996, 'Niggli Verlag', 'Bay D-03', 2, 2, 'Swiss modernist manual on constructive graphic order, proportional columns, and typographic clarity.'),
  ('BK-204', 'LK-DES-04', 'The Elements of Typographic Style', 'Robert Bringhurst', '978-0-8817-9212-6', 'Design', 2012, 'Hartley & Marks', 'Bay D-04', 2, 2, 'Poetic and authoritative reference on rhythm, page proportion, historical typefaces, and book architecture.'),
  ('BK-205', 'LK-DES-05', 'Don\'t Make Me Think', 'Steve Krug', '978-0-3219-6551-6', 'Design', 2014, 'New Riders', 'Bay D-05', 3, 3, 'A common-sense approach to web usability, scannable hierarchy, and effortless interface navigation.'),
  ('BK-301', 'LK-PHI-01', 'Meditations', 'Marcus Aurelius', '978-0-8129-6825-5', 'Philosophy', 2002, 'Modern Library', 'Bay P-01', 4, 4, 'Private Stoic notebooks of the Roman Emperor reflecting on reason, discipline, duty, and inner stillness.'),
  ('BK-302', 'LK-PHI-02', 'Critique of Pure Reason', 'Immanuel Kant', '978-0-5216-5729-7', 'Philosophy', 1998, 'Cambridge University Press', 'Bay P-02', 2, 2, 'Kantâ€™s foundational work investigating synthetic a priori knowledge, space, time, and the limits of metaphysics.'),
  ('BK-303', 'LK-PHI-03', 'The Republic', 'Plato', '978-0-4650-6934-7', 'Philosophy', 1991, 'Basic Books', 'Bay P-03', 3, 3, 'Socratic dialogues examining justice, the ideal city-state, the Allegory of the Cave, and philosopher-kings.'),
  ('BK-304', 'LK-PHI-04', 'Being and Time', 'Martin Heidegger', '978-0-0615-7559-4', 'Philosophy', 1962, 'Harper Perennial', 'Bay P-04', 2, 2, 'Twentieth-century phenomenological inquiry into Dasein, temporality, and the fundamental question of Being.'),
  ('BK-305', 'LK-PHI-05', 'Nicomachean Ethics', 'Aristotle', '978-0-1404-4949-5', 'Philosophy', 2004, 'Penguin Classics', 'Bay P-05', 3, 3, 'Aristotleâ€™s foundational inquiry into virtue, practical wisdom, friendship, and human flourishing (eudaimonia).'),
  ('BK-306', 'LK-PHI-06', 'Thus Spoke Zarathustra', 'Friedrich Nietzsche', '978-0-1404-4118-5', 'Philosophy', 1961, 'Penguin Classics', 'Bay P-06', 2, 2, 'Philosophical prose poem exploring self-overcoming, eternal recurrence, and the creation of new values.'),
  ('BK-401', 'LK-LIT-01', 'The Trial', 'Franz Kafka', '978-0-8052-0999-0', 'Literature', 1925, 'Schocken Books', 'Bay L-01', 4, 3, 'Josef K. navigates an inscrutable legal labyrinth—the literary inspiration behind order at LABKAFKA.'),
  ('BK-402', 'LK-LIT-02', 'The Metamorphosis', 'Franz Kafka', '978-0-5532-1369-0', 'Literature', 1915, 'Bantam Classics', 'Bay L-02', 3, 3, 'Gregor Samsaâ€™s sudden transformation and the quiet alienation of modern family and labor.'),
  ('BK-403', 'LK-LIT-03', 'Crime and Punishment', 'Fyodor Dostoevsky', '978-0-1430-5814-4', 'Literature', 1866, 'Penguin Classics', 'Bay L-03', 3, 3, 'Psychological study of guilt, conscience, and moral redemption in nineteenth-century St. Petersburg.'),
  ('BK-404', 'LK-LIT-04', '1984', 'George Orwell', '978-0-4515-2493-5', 'Literature', 1949, 'Signet Classic', 'Bay L-04', 4, 4, 'Dystopian masterwork exploring surveillance, historical erasure, language control, and truth.'),
  ('BK-405', 'LK-LIT-05', 'The Brothers Karamazov', 'Fyodor Dostoevsky', '978-0-3745-2837-9', 'Literature', 2002, 'Farrar, Straus and Giroux', 'Bay L-05', 3, 3, 'Monumental philosophical novel of faith, doubt, free will, and family conflict in nineteenth-century Russia.'),
  ('BK-406', 'LK-LIT-06', 'To Kill a Mockingbird', 'Harper Lee', '978-0-0609-3546-7', 'Literature', 2002, 'Harper Perennial', 'Bay L-06', 4, 4, 'Classic American novel examining moral courage, empathy, and racial injustice through a childâ€™s eyes.'),
  ('BK-407', 'LK-LIT-07', 'The Great Gatsby', 'F. Scott Fitzgerald', '978-0-7432-7356-5', 'Literature', 2004, 'Scribner', 'Bay L-07', 4, 4, 'Jazz Age portrait of ambition, illusion, and the American Dream along Long Islandâ€™s shores.'),
  ('BK-501', 'LK-MED-01', 'The Emperor of All Maladies', 'Siddhartha Mukherjee', '978-1-4391-7091-5', 'Medicine', 2010, 'Scribner', 'Bay M-01', 3, 3, 'Pulitzer Prize-winning biography of cancer, tracing four thousand years of medical discovery and resilience.'),
  ('BK-502', 'LK-MED-02', 'Being Mortal', 'Atul Gawande', '978-0-8050-9515-9', 'Medicine', 2014, 'Metropolitan Books', 'Bay M-02', 3, 2, 'A surgeon examines medicine, aging, dignity, and what truly matters at the end of life.'),
  ('BK-503', 'LK-MED-03', 'When Breath Becomes Air', 'Paul Kalanithi', '978-0-8129-8840-6', 'Medicine', 2016, 'Random House', 'Bay M-03', 2, 2, 'A neurosurgeonâ€™s deeply moving memoir on facing terminal illness and finding meaning in mortality.'),
  ('BK-504', 'LK-MED-04', 'Gray\'s Anatomy', 'Henry Gray', '978-0-4430-6684-9', 'Medicine', 2008, 'Churchill Livingstone', 'Bay M-04', 2, 1, 'The definitive anatomical reference of the human body, trusted by clinicians and students for generations.'),
  ('BK-505', 'LK-MED-05', 'The Checklist Manifesto', 'Atul Gawande', '978-0-3124-3000-9', 'Medicine', 2011, 'Picador', 'Bay M-05', 3, 3, 'How disciplined checklists reduce critical errors in surgery, aviation, and high-stakes engineering.'),
  ('BK-601', 'LK-PG-01', 'Atomic Habits', 'James Clear', '978-0-7352-1129-2', 'Personal Growth', 2018, 'Avery', 'Bay G-01', 4, 4, 'An actionable framework for building good habits, breaking bad ones, and mastering tiny daily improvements.'),
  ('BK-602', 'LK-PG-02', 'Deep Work', 'Cal Newport', '978-1-4555-8669-1', 'Personal Growth', 2016, 'Grand Central', 'Bay G-02', 3, 2, 'Rules for focused success in a distracted world through deliberate, distraction-free concentration.'),
  ('BK-603', 'LK-PG-03', 'Man\'s Search for Meaning', 'Viktor E. Frankl', '978-0-8070-1427-1', 'Personal Growth', 1946, 'Beacon Press', 'Bay G-03', 3, 3, 'Psychiatrist Viktor Franklâ€™s landmark exploration of human resilience, purpose, and logotherapy.'),
  ('BK-604', 'LK-PG-04', 'The 7 Habits of Highly Effective People', 'Stephen R. Covey', '978-0-7432-6951-3', 'Personal Growth', 1989, 'Free Press', 'Bay G-04', 3, 3, 'Principle-centered approach to personal leadership, proactive responsibility, and effective collaboration.'),
  ('BK-605', 'LK-PG-05', 'Mindset: The New Psychology of Success', 'Carol S. Dweck', '978-0-3454-7232-8', 'Personal Growth', 2007, 'Ballantine Books', 'Bay G-05', 3, 3, 'Groundbreaking research contrasting fixed and growth mindsets in learning, leadership, and resilience.'),
  ('BK-606', 'LK-PG-06', 'How to Win Friends and Influence People', 'Dale Carnegie', '978-0-6710-2703-2', 'Personal Growth', 1998, 'Pocket Books', 'Bay G-06', 4, 4, 'Enduring manual on empathetic listening, genuine appreciation, and persuasive human communication.'),
  ('BK-701', 'LK-SCI-01', 'A Brief History of Time', 'Stephen Hawking', '978-0-5533-8016-3', 'Science', 1988, 'Bantam Books', 'Bay S-01', 3, 3, 'From the Big Bang to black holes: an accessible journey through modern cosmology and quantum gravity.'),
  ('BK-702', 'LK-SCI-02', 'Cosmos', 'Carl Sagan', '978-0-3455-3943-4', 'Science', 1980, 'Ballantine Books', 'Bay S-02', 3, 2, 'Carl Saganâ€™s poetic chronicle of cosmic evolution, scientific curiosity, and humanityâ€™s place in the universe.'),
  ('BK-703', 'LK-SCI-03', 'The Selfish Gene', 'Richard Dawkins', '978-0-1987-8860-7', 'Science', 1976, 'Oxford University Press', 'Bay S-03', 2, 2, 'Influential gene-centered view of natural selection, evolutionary biology, and cultural memes.'),
  ('BK-704', 'LK-SCI-04', 'Sapiens: A Brief History of Humankind', 'Yuval Noah Harari', '978-0-0623-1609-7', 'Science', 2015, 'Harper', 'Bay S-04', 4, 3, 'Sweeping narrative of human history from the Cognitive Revolution to modern science and society.'),
  ('BK-705', 'LK-SCI-05', 'The Origin of Species', 'Charles Darwin', '978-0-4515-2906-0', 'Science', 2003, 'Signet Classic', 'Bay S-05', 2, 2, 'Darwinâ€™s landmark treatise introducing natural selection and the shared ancestry of life on Earth.'),
  ('BK-706', 'LK-SCI-06', 'Astrophysics for People in a Hurry', 'Neil deGrasse Tyson', '978-0-3936-0939-4', 'Science', 2017, 'W. W. Norton', 'Bay S-06', 3, 3, 'Crisp, witty essays on dark matter, dark energy, exoplanets, and the cosmic perspective.'),
  ('BK-707', 'LK-SCI-07', 'The Gene: An Intimate History', 'Siddhartha Mukherjee', '978-1-4767-3350-0', 'Science', 2016, 'Scribner', 'Bay S-07', 3, 3, 'Comprehensive story of heredity, DNA, CRISPR, and the ethical frontiers of genetic science.'),
  ('BK-801', 'LK-HIS-01', 'The Wealth of Nations', 'Adam Smith', '978-0-5535-8597-1', 'History', 1776, 'Bantam Classics', 'Bay H-01', 2, 2, 'Foundational treatise on classical economics, division of labor, markets, and national prosperity.'),
  ('BK-802', 'LK-HIS-02', 'Guns, Germs, and Steel', 'Jared Diamond', '978-0-3933-5432-4', 'History', 1997, 'W. W. Norton', 'Bay H-02', 3, 3, 'Pulitzer Prize-winning analysis of how geography and ecology shaped the fates of human civilizations.'),
  ('BK-803', 'LK-HIS-03', 'The Silk Roads', 'Peter Frankopan', '978-1-1019-1237-9', 'History', 2015, 'Vintage Books', 'Bay H-03', 3, 2, 'A new history of the world centered on the trade routes linking East and West across Eurasia.'),
  ('BK-804', 'LK-HIS-04', 'Thinking, Fast and Slow', 'Daniel Kahneman', '978-0-3745-3355-7', 'History', 2011, 'Farrar, Straus and Giroux', 'Bay H-04', 3, 3, 'Nobel laureate Daniel Kahnemanâ€™s landmark exploration of System 1 intuition, System 2 reasoning, and cognitive bias.'),
  ('BK-805', 'LK-HIS-05', 'SPQR: A History of Ancient Rome', 'Mary Beard', '978-0-8714-0423-7', 'History', 2015, 'Liveright', 'Bay H-05', 3, 3, 'Vivid chronicle of how a small Iron Age village became the Mediterraneanâ€™s enduring superpower.');
