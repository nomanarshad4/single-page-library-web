/*
 * LABKAFKA Library Web App
 * Main JavaScript file (jQuery + localStorage)
 */

(function ($) {
  'use strict';

  // localStorage keys
  const STORAGE_KEYS = {
    books: 'labkafka_books_v5',
    loans: 'labkafka_loans_v3',
    waitlist: 'labkafka_waitlist_v3',
    cart: 'labkafka_cart_v3',
    myBooks: 'labkafka_my_books_v1',
    auth: 'labkafka_auth_v1'
  };

  function getBookCoverUrl(isbn) {
    const clean = String(isbn || '').replace(/[-\s]/g, '');
    return 'https://covers.openlibrary.org/b/isbn/' + encodeURIComponent(clean) + '-M.jpg';
  }

  const FALLBACK_COVER_SVG =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 140 200'%3E" +
    "%3Crect width='140' height='200' rx='6' fill='%231D1420' stroke='%23D4F338' stroke-width='2'/%3E" +
    "%3Ctext x='70' y='92' text-anchor='middle' font-family='Georgia,serif' font-style='italic' font-size='18' fill='%23EDE0BE'%3ELABKAFKA%3C/text%3E" +
    "%3Ctext x='70' y='118' text-anchor='middle' font-family='sans-serif' font-size='10' fill='%23D4F338'%3EARCHIVE EDITION%3C/text%3E%3C/svg%3E";

  const DAILY_OVERDUE_FINE = 25; // Rs. 25 per overdue day
  const MAX_CART_ITEMS = 4;
  // OAuth 2.0 Web Client ID from https://console.cloud.google.com/apis/credentials (Project: LABKAFKA Library)
  const GOOGLE_CLIENT_ID = '922791313871-p3s59r2cn8t19b9e9m4j705s8lccvh4b.apps.googleusercontent.com';

  function hasLiveBackend() {
    return !!(window.LabkafkaApi && window.LabkafkaApi.isEnabled());
  }

  /* ------------------------------------------------------------------------
     2. XSS PROTECTION UTILITY (Output Escaping)
     ------------------------------------------------------------------------ */
  function escapeHTML(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ------------------------------------------------------------------------
     3. DATE HELPERS
     ------------------------------------------------------------------------ */
  function formatISODate(dateObj) {
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    return year + '-' + month + '-' + day;
  }

  function todayISO() {
    return formatISODate(new Date());
  }

  function addDays(isoDateStr, days) {
    const parts = isoDateStr.split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    d.setDate(d.getDate() + Number(days));
    return formatISODate(d);
  }

  function diffDaysFromToday(dueIsoStr) {
    const todayParts = todayISO().split('-').map(Number);
    const dueParts = dueIsoStr.split('-').map(Number);
    const t = new Date(todayParts[0], todayParts[1] - 1, todayParts[2]);
    const d = new Date(dueParts[0], dueParts[1] - 1, dueParts[2]);
    return Math.floor((t - d) / (1000 * 60 * 60 * 24));
  }

  function formatDisplayDate(isoDateStr) {
    if (!isoDateStr) return '\u2014';
    const parts = isoDateStr.split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return String(d.getDate()).padStart(2, '0') + ' ' + months[d.getMonth()] + ' ' + d.getFullYear();
  }

  /* ------------------------------------------------------------------------
     4. REAL, WELL-KNOWN SEED CATALOG ACROSS ALL CATEGORIES
     ------------------------------------------------------------------------ */
  function createSeedData() {
    const today = todayISO();
    const books = [
      // --- COMPUTER SCIENCE (4 Iconic Classics) ---
      {
        id: 'BK-101',
        callNo: 'LK-CS-01',
        title: 'Introduction to Algorithms (CLRS)',
        author: 'Cormen, Leiserson, Rivest & Stein',
        isbn: '978-0-2620-3384-8',
        category: 'Computer Science',
        year: 2009,
        publisher: 'MIT Press',
        shelf: 'Bay C-01',
        totalCopies: 4,
        availableCopies: 3,
        synopsis: 'The comprehensive reference on data structures, graph algorithms, dynamic programming, and computational complexity.'
      },
      {
        id: 'BK-102',
        callNo: 'LK-CS-02',
        title: 'Clean Code',
        author: 'Robert C. Martin',
        isbn: '978-0-1323-5088-4',
        category: 'Computer Science',
        year: 2008,
        publisher: 'Prentice Hall',
        shelf: 'Bay C-02',
        totalCopies: 3,
        availableCopies: 1,
        synopsis: 'A handbook of agile software craftsmanship covering readable naming, modular functions, and maintainable code.'
      },
      {
        id: 'BK-103',
        callNo: 'LK-CS-03',
        title: 'Design Patterns (Gang of Four)',
        author: 'Gamma, Helm, Johnson & Vlissides',
        isbn: '978-0-2016-3361-0',
        category: 'Computer Science',
        year: 1994,
        publisher: 'Addison-Wesley',
        shelf: 'Bay C-03',
        totalCopies: 3,
        availableCopies: 3,
        synopsis: 'Foundational catalog of 23 creational, structural, and behavioral object-oriented software design patterns.'
      },
      {
        id: 'BK-104',
        callNo: 'LK-CS-04',
        title: 'Structure & Interpretation of Computer Programs',
        author: 'Harold Abelson & Gerald Jay Sussman',
        isbn: '978-0-2625-1087-5',
        category: 'Computer Science',
        year: 1996,
        publisher: 'MIT Press',
        shelf: 'Bay C-04',
        totalCopies: 2,
        availableCopies: 2,
        synopsis: 'MITâ€™s celebrated treatise on abstraction, recursion, interpreters, and metalinguistic computation.'
      },
      {
        id: 'BK-105',
        callNo: 'LK-CS-05',
        title: 'Designing Data-Intensive Applications',
        author: 'Martin Kleppmann',
        isbn: '978-1-4493-7332-0',
        category: 'Computer Science',
        year: 2017,
        publisher: "O'Reilly Media",
        shelf: 'Bay C-05',
        totalCopies: 4,
        availableCopies: 4,
        synopsis: 'The big ideas behind reliable, scalable, and maintainable distributed data systems and storage engines.'
      },
      {
        id: 'BK-106',
        callNo: 'LK-CS-06',
        title: 'The Pragmatic Programmer',
        author: 'David Thomas & Andrew Hunt',
        isbn: '978-0-1359-5705-9',
        category: 'Computer Science',
        year: 2019,
        publisher: 'Addison-Wesley',
        shelf: 'Bay C-06',
        totalCopies: 3,
        availableCopies: 3,
        synopsis: 'Timeless software engineering wisdom on orthogonality, tracer bullets, automation, and craft.'
      },

      // --- DESIGN & ARCHITECTURE (4 Iconic Classics) ---
      {
        id: 'BK-201',
        callNo: 'LK-DES-01',
        title: 'The Design of Everyday Things',
        author: 'Don Norman',
        isbn: '978-0-4650-5065-9',
        category: 'Design',
        year: 2013,
        publisher: 'Basic Books',
        shelf: 'Bay D-01',
        totalCopies: 2,
        availableCopies: 0, // Showcases Waitlist + Overdue Fine
        synopsis: 'Landmark study of human-centered affordances, signifiers, conceptual models, and intuitive product usability.'
      },
      {
        id: 'BK-202',
        callNo: 'LK-DES-02',
        title: 'Thinking with Type',
        author: 'Ellen Lupton',
        isbn: '978-1-5689-8969-3',
        category: 'Design',
        year: 2010,
        publisher: 'Princeton Architectural Press',
        shelf: 'Bay D-02',
        totalCopies: 3,
        availableCopies: 2,
        synopsis: 'Essential visual guide to typographic hierarchy, grid proportions, letterforms, and editorial composition.'
      },
      {
        id: 'BK-203',
        callNo: 'LK-DES-03',
        title: 'Grid Systems in Graphic Design',
        author: 'Josef M\u00fcller-Brockmann',
        isbn: '978-3-7212-0145-1',
        category: 'Design',
        year: 1996,
        publisher: 'Niggli Verlag',
        shelf: 'Bay D-03',
        totalCopies: 2,
        availableCopies: 2,
        synopsis: 'Swiss modernist manual on constructive graphic order, proportional columns, and typographic clarity.'
      },
      {
        id: 'BK-204',
        callNo: 'LK-DES-04',
        title: 'The Elements of Typographic Style',
        author: 'Robert Bringhurst',
        isbn: '978-0-8817-9212-6',
        category: 'Design',
        year: 2012,
        publisher: 'Hartley & Marks',
        shelf: 'Bay D-04',
        totalCopies: 2,
        availableCopies: 2,
        synopsis: 'Poetic and authoritative reference on rhythm, page proportion, historical typefaces, and book architecture.'
      },
      {
        id: 'BK-205',
        callNo: 'LK-DES-05',
        title: "Don't Make Me Think",
        author: 'Steve Krug',
        isbn: '978-0-3219-6551-6',
        category: 'Design',
        year: 2014,
        publisher: 'New Riders',
        shelf: 'Bay D-05',
        totalCopies: 3,
        availableCopies: 3,
        synopsis: 'A common-sense approach to web usability, scannable hierarchy, and effortless interface navigation.'
      },

      // --- PHILOSOPHY (4 Iconic Classics) ---
      {
        id: 'BK-301',
        callNo: 'LK-PHI-01',
        title: 'Meditations',
        author: 'Marcus Aurelius',
        isbn: '978-0-8129-6825-5',
        category: 'Philosophy',
        year: 2002,
        publisher: 'Modern Library',
        shelf: 'Bay P-01',
        totalCopies: 4,
        availableCopies: 4,
        synopsis: 'Private Stoic notebooks of the Roman Emperor reflecting on reason, discipline, duty, and inner stillness.'
      },
      {
        id: 'BK-302',
        callNo: 'LK-PHI-02',
        title: 'Critique of Pure Reason',
        author: 'Immanuel Kant',
        isbn: '978-0-5216-5729-7',
        category: 'Philosophy',
        year: 1998,
        publisher: 'Cambridge University Press',
        shelf: 'Bay P-02',
        totalCopies: 2,
        availableCopies: 2,
        synopsis: 'Kantâ€™s foundational work investigating synthetic a priori knowledge, space, time, and the limits of metaphysics.'
      },
      {
        id: 'BK-303',
        callNo: 'LK-PHI-03',
        title: 'The Republic',
        author: 'Plato',
        isbn: '978-0-4650-6934-7',
        category: 'Philosophy',
        year: 1991,
        publisher: 'Basic Books',
        shelf: 'Bay P-03',
        totalCopies: 3,
        availableCopies: 3,
        synopsis: 'Socratic dialogues examining justice, the ideal city-state, the Allegory of the Cave, and philosopher-kings.'
      },
      {
        id: 'BK-304',
        callNo: 'LK-PHI-04',
        title: 'Being and Time',
        author: 'Martin Heidegger',
        isbn: '978-0-0615-7559-4',
        category: 'Philosophy',
        year: 1962,
        publisher: 'Harper Perennial',
        shelf: 'Bay P-04',
        totalCopies: 2,
        availableCopies: 2,
        synopsis: 'Twentieth-century phenomenological inquiry into Dasein, temporality, and the fundamental question of Being.'
      },
      {
        id: 'BK-305',
        callNo: 'LK-PHI-05',
        title: 'Nicomachean Ethics',
        author: 'Aristotle',
        isbn: '978-0-1404-4949-5',
        category: 'Philosophy',
        year: 2004,
        publisher: 'Penguin Classics',
        shelf: 'Bay P-05',
        totalCopies: 3,
        availableCopies: 3,
        synopsis: 'Aristotleâ€™s foundational inquiry into virtue, practical wisdom, friendship, and human flourishing (eudaimonia).'
      },
      {
        id: 'BK-306',
        callNo: 'LK-PHI-06',
        title: 'Thus Spoke Zarathustra',
        author: 'Friedrich Nietzsche',
        isbn: '978-0-1404-4118-5',
        category: 'Philosophy',
        year: 1961,
        publisher: 'Penguin Classics',
        shelf: 'Bay P-06',
        totalCopies: 2,
        availableCopies: 2,
        synopsis: 'Philosophical prose poem exploring self-overcoming, eternal recurrence, and the creation of new values.'
      },

      // --- LITERATURE & FICTION (4 Iconic Classics) ---
      {
        id: 'BK-401',
        callNo: 'LK-LIT-01',
        title: 'The Trial',
        author: 'Franz Kafka',
        isbn: '978-0-8052-0999-0',
        category: 'Literature',
        year: 1925,
        publisher: 'Schocken Books',
        shelf: 'Bay L-01',
        totalCopies: 4,
        availableCopies: 3,
        synopsis: 'Josef K. navigates an inscrutable legal labyrinth\u2014the literary inspiration behind order at LABKAFKA.'
      },
      {
        id: 'BK-402',
        callNo: 'LK-LIT-02',
        title: 'The Metamorphosis',
        author: 'Franz Kafka',
        isbn: '978-0-5532-1369-0',
        category: 'Literature',
        year: 1915,
        publisher: 'Bantam Classics',
        shelf: 'Bay L-02',
        totalCopies: 3,
        availableCopies: 3,
        synopsis: 'Gregor Samsaâ€™s sudden transformation and the quiet alienation of modern family and labor.'
      },
      {
        id: 'BK-403',
        callNo: 'LK-LIT-03',
        title: 'Crime and Punishment',
        author: 'Fyodor Dostoevsky',
        isbn: '978-0-1430-5814-4',
        category: 'Literature',
        year: 1866,
        publisher: 'Penguin Classics',
        shelf: 'Bay L-03',
        totalCopies: 3,
        availableCopies: 3,
        synopsis: 'Psychological study of guilt, conscience, and moral redemption in nineteenth-century St. Petersburg.'
      },
      {
        id: 'BK-404',
        callNo: 'LK-LIT-04',
        title: '1984',
        author: 'George Orwell',
        isbn: '978-0-4515-2493-5',
        category: 'Literature',
        year: 1949,
        publisher: 'Signet Classic',
        shelf: 'Bay L-04',
        totalCopies: 4,
        availableCopies: 4,
        synopsis: 'Dystopian masterwork exploring surveillance, historical erasure, language control, and truth.'
      },
      {
        id: 'BK-405',
        callNo: 'LK-LIT-05',
        title: 'The Brothers Karamazov',
        author: 'Fyodor Dostoevsky',
        isbn: '978-0-3745-2837-9',
        category: 'Literature',
        year: 2002,
        publisher: 'Farrar, Straus and Giroux',
        shelf: 'Bay L-05',
        totalCopies: 3,
        availableCopies: 3,
        synopsis: 'Monumental philosophical novel of faith, doubt, free will, and family conflict in nineteenth-century Russia.'
      },
      {
        id: 'BK-406',
        callNo: 'LK-LIT-06',
        title: 'To Kill a Mockingbird',
        author: 'Harper Lee',
        isbn: '978-0-0609-3546-7',
        category: 'Literature',
        year: 2002,
        publisher: 'Harper Perennial',
        shelf: 'Bay L-06',
        totalCopies: 4,
        availableCopies: 4,
        synopsis: 'Classic American novel examining moral courage, empathy, and racial injustice through a childâ€™s eyes.'
      },
      {
        id: 'BK-407',
        callNo: 'LK-LIT-07',
        title: 'The Great Gatsby',
        author: 'F. Scott Fitzgerald',
        isbn: '978-0-7432-7356-5',
        category: 'Literature',
        year: 2004,
        publisher: 'Scribner',
        shelf: 'Bay L-07',
        totalCopies: 4,
        availableCopies: 4,
        synopsis: 'Jazz Age portrait of ambition, illusion, and the American Dream along Long Islandâ€™s shores.'
      },

      // --- MEDICINE & HEALTH (4 Iconic Classics) ---
      {
        id: 'BK-501',
        callNo: 'LK-MED-01',
        title: 'The Emperor of All Maladies',
        author: 'Siddhartha Mukherjee',
        isbn: '978-1-4391-7091-5',
        category: 'Medicine',
        year: 2010,
        publisher: 'Scribner',
        shelf: 'Bay M-01',
        totalCopies: 3,
        availableCopies: 3,
        synopsis: 'Pulitzer Prize-winning biography of cancer, tracing four thousand years of medical discovery and resilience.'
      },
      {
        id: 'BK-502',
        callNo: 'LK-MED-02',
        title: 'Being Mortal',
        author: 'Atul Gawande',
        isbn: '978-0-8050-9515-9',
        category: 'Medicine',
        year: 2014,
        publisher: 'Metropolitan Books',
        shelf: 'Bay M-02',
        totalCopies: 3,
        availableCopies: 2,
        synopsis: 'A surgeon examines medicine, aging, dignity, and what truly matters at the end of life.'
      },
      {
        id: 'BK-503',
        callNo: 'LK-MED-03',
        title: 'When Breath Becomes Air',
        author: 'Paul Kalanithi',
        isbn: '978-0-8129-8840-6',
        category: 'Medicine',
        year: 2016,
        publisher: 'Random House',
        shelf: 'Bay M-03',
        totalCopies: 2,
        availableCopies: 2,
        synopsis: 'A neurosurgeonâ€™s deeply moving memoir on facing terminal illness and finding meaning in mortality.'
      },
      {
        id: 'BK-504',
        callNo: 'LK-MED-04',
        title: "Gray's Anatomy",
        author: 'Henry Gray',
        isbn: '978-0-4430-6684-9',
        category: 'Medicine',
        year: 2008,
        publisher: 'Churchill Livingstone',
        shelf: 'Bay M-04',
        totalCopies: 2,
        availableCopies: 1,
        synopsis: 'The definitive anatomical reference of the human body, trusted by clinicians and students for generations.'
      },
      {
        id: 'BK-505',
        callNo: 'LK-MED-05',
        title: 'The Checklist Manifesto',
        author: 'Atul Gawande',
        isbn: '978-0-3124-3000-9',
        category: 'Medicine',
        year: 2011,
        publisher: 'Picador',
        shelf: 'Bay M-05',
        totalCopies: 3,
        availableCopies: 3,
        synopsis: 'How disciplined checklists reduce critical errors in surgery, aviation, and high-stakes engineering.'
      },

      // --- PERSONAL GROWTH (4 Iconic Classics) ---
      {
        id: 'BK-601',
        callNo: 'LK-PG-01',
        title: 'Atomic Habits',
        author: 'James Clear',
        isbn: '978-0-7352-1129-2',
        category: 'Personal Growth',
        year: 2018,
        publisher: 'Avery',
        shelf: 'Bay G-01',
        totalCopies: 4,
        availableCopies: 4,
        synopsis: 'An actionable framework for building good habits, breaking bad ones, and mastering tiny daily improvements.'
      },
      {
        id: 'BK-602',
        callNo: 'LK-PG-02',
        title: 'Deep Work',
        author: 'Cal Newport',
        isbn: '978-1-4555-8669-1',
        category: 'Personal Growth',
        year: 2016,
        publisher: 'Grand Central',
        shelf: 'Bay G-02',
        totalCopies: 3,
        availableCopies: 2,
        synopsis: 'Rules for focused success in a distracted world through deliberate, distraction-free concentration.'
      },
      {
        id: 'BK-603',
        callNo: 'LK-PG-03',
        title: "Man's Search for Meaning",
        author: 'Viktor E. Frankl',
        isbn: '978-0-8070-1427-1',
        category: 'Personal Growth',
        year: 1946,
        publisher: 'Beacon Press',
        shelf: 'Bay G-03',
        totalCopies: 3,
        availableCopies: 3,
        synopsis: 'Psychiatrist Viktor Franklâ€™s landmark exploration of human resilience, purpose, and logotherapy.'
      },
      {
        id: 'BK-604',
        callNo: 'LK-PG-04',
        title: 'The 7 Habits of Highly Effective People',
        author: 'Stephen R. Covey',
        isbn: '978-0-7432-6951-3',
        category: 'Personal Growth',
        year: 1989,
        publisher: 'Free Press',
        shelf: 'Bay G-04',
        totalCopies: 3,
        availableCopies: 3,
        synopsis: 'Principle-centered approach to personal leadership, proactive responsibility, and effective collaboration.'
      },
      {
        id: 'BK-605',
        callNo: 'LK-PG-05',
        title: 'Mindset: The New Psychology of Success',
        author: 'Carol S. Dweck',
        isbn: '978-0-3454-7232-8',
        category: 'Personal Growth',
        year: 2007,
        publisher: 'Ballantine Books',
        shelf: 'Bay G-05',
        totalCopies: 3,
        availableCopies: 3,
        synopsis: 'Groundbreaking research contrasting fixed and growth mindsets in learning, leadership, and resilience.'
      },
      {
        id: 'BK-606',
        callNo: 'LK-PG-06',
        title: 'How to Win Friends and Influence People',
        author: 'Dale Carnegie',
        isbn: '978-0-6710-2703-2',
        category: 'Personal Growth',
        year: 1998,
        publisher: 'Pocket Books',
        shelf: 'Bay G-06',
        totalCopies: 4,
        availableCopies: 4,
        synopsis: 'Enduring manual on empathetic listening, genuine appreciation, and persuasive human communication.'
      },

      // --- SCIENCE & PHYSICS (4 Iconic Classics) ---
      {
        id: 'BK-701',
        callNo: 'LK-SCI-01',
        title: 'A Brief History of Time',
        author: 'Stephen Hawking',
        isbn: '978-0-5533-8016-3',
        category: 'Science',
        year: 1988,
        publisher: 'Bantam Books',
        shelf: 'Bay S-01',
        totalCopies: 3,
        availableCopies: 3,
        synopsis: 'From the Big Bang to black holes: an accessible journey through modern cosmology and quantum gravity.'
      },
      {
        id: 'BK-702',
        callNo: 'LK-SCI-02',
        title: 'Cosmos',
        author: 'Carl Sagan',
        isbn: '978-0-3455-3943-4',
        category: 'Science',
        year: 1980,
        publisher: 'Ballantine Books',
        shelf: 'Bay S-02',
        totalCopies: 3,
        availableCopies: 2,
        synopsis: 'Carl Saganâ€™s poetic chronicle of cosmic evolution, scientific curiosity, and humanityâ€™s place in the universe.'
      },
      {
        id: 'BK-703',
        callNo: 'LK-SCI-03',
        title: 'The Selfish Gene',
        author: 'Richard Dawkins',
        isbn: '978-0-1987-8860-7',
        category: 'Science',
        year: 1976,
        publisher: 'Oxford University Press',
        shelf: 'Bay S-03',
        totalCopies: 2,
        availableCopies: 2,
        synopsis: 'Influential gene-centered view of natural selection, evolutionary biology, and cultural memes.'
      },
      {
        id: 'BK-704',
        callNo: 'LK-SCI-04',
        title: 'Sapiens: A Brief History of Humankind',
        author: 'Yuval Noah Harari',
        isbn: '978-0-0623-1609-7',
        category: 'Science',
        year: 2015,
        publisher: 'Harper',
        shelf: 'Bay S-04',
        totalCopies: 4,
        availableCopies: 3,
        synopsis: 'Sweeping narrative of human history from the Cognitive Revolution to modern science and society.'
      },
      {
        id: 'BK-705',
        callNo: 'LK-SCI-05',
        title: 'The Origin of Species',
        author: 'Charles Darwin',
        isbn: '978-0-4515-2906-0',
        category: 'Science',
        year: 2003,
        publisher: 'Signet Classic',
        shelf: 'Bay S-05',
        totalCopies: 2,
        availableCopies: 2,
        synopsis: 'Darwinâ€™s landmark treatise introducing natural selection and the shared ancestry of life on Earth.'
      },
      {
        id: 'BK-706',
        callNo: 'LK-SCI-06',
        title: 'Astrophysics for People in a Hurry',
        author: 'Neil deGrasse Tyson',
        isbn: '978-0-3936-0939-4',
        category: 'Science',
        year: 2017,
        publisher: 'W. W. Norton',
        shelf: 'Bay S-06',
        totalCopies: 3,
        availableCopies: 3,
        synopsis: 'Crisp, witty essays on dark matter, dark energy, exoplanets, and the cosmic perspective.'
      },
      {
        id: 'BK-707',
        callNo: 'LK-SCI-07',
        title: 'The Gene: An Intimate History',
        author: 'Siddhartha Mukherjee',
        isbn: '978-1-4767-3350-0',
        category: 'Science',
        year: 2016,
        publisher: 'Scribner',
        shelf: 'Bay S-07',
        totalCopies: 3,
        availableCopies: 3,
        synopsis: 'Comprehensive story of heredity, DNA, CRISPR, and the ethical frontiers of genetic science.'
      },

      // --- HISTORY & ECONOMICS (4 Iconic Classics) ---
      {
        id: 'BK-801',
        callNo: 'LK-HIS-01',
        title: 'The Wealth of Nations',
        author: 'Adam Smith',
        isbn: '978-0-5535-8597-1',
        category: 'History',
        year: 1776,
        publisher: 'Bantam Classics',
        shelf: 'Bay H-01',
        totalCopies: 2,
        availableCopies: 2,
        synopsis: 'Foundational treatise on classical economics, division of labor, markets, and national prosperity.'
      },
      {
        id: 'BK-802',
        callNo: 'LK-HIS-02',
        title: 'Guns, Germs, and Steel',
        author: 'Jared Diamond',
        isbn: '978-0-3933-5432-4',
        category: 'History',
        year: 1997,
        publisher: 'W. W. Norton',
        shelf: 'Bay H-02',
        totalCopies: 3,
        availableCopies: 3,
        synopsis: 'Pulitzer Prize-winning analysis of how geography and ecology shaped the fates of human civilizations.'
      },
      {
        id: 'BK-803',
        callNo: 'LK-HIS-03',
        title: 'The Silk Roads',
        author: 'Peter Frankopan',
        isbn: '978-1-1019-1237-9',
        category: 'History',
        year: 2015,
        publisher: 'Vintage Books',
        shelf: 'Bay H-03',
        totalCopies: 3,
        availableCopies: 2,
        synopsis: 'A new history of the world centered on the trade routes linking East and West across Eurasia.'
      },
      {
        id: 'BK-804',
        callNo: 'LK-HIS-04',
        title: 'Thinking, Fast and Slow',
        author: 'Daniel Kahneman',
        isbn: '978-0-3745-3355-7',
        category: 'History',
        year: 2011,
        publisher: 'Farrar, Straus and Giroux',
        shelf: 'Bay H-04',
        totalCopies: 3,
        availableCopies: 3,
        synopsis: 'Nobel laureate Daniel Kahnemanâ€™s landmark exploration of System 1 intuition, System 2 reasoning, and cognitive bias.'
      },
      {
        id: 'BK-805',
        callNo: 'LK-HIS-05',
        title: 'SPQR: A History of Ancient Rome',
        author: 'Mary Beard',
        isbn: '978-0-8714-0423-7',
        category: 'History',
        year: 2015,
        publisher: 'Liveright',
        shelf: 'Bay H-05',
        totalCopies: 3,
        availableCopies: 3,
        synopsis: 'Vivid chronicle of how a small Iron Age village became the Mediterraneanâ€™s enduring superpower.'
      }
    ];

    const loans = [
      {
        id: 'SLIP-2601',
        bookId: 'BK-201',
        bookTitle: 'The Design of Everyday Things',
        bookCallNo: 'LK-DES-01',
        borrowerName: 'Ayesha Siddiqui',
        memberId: 'F25-CS-014',
        email: 'f2025cs014@niit.edu.pk',
        loanType: 'Home Loan',
        issueDate: addDays(today, -18),
        dueDate: addDays(today, -4), // 4 days overdue -> Rs. 100 fine
        addons: ['24h Alert'],
        notes: 'HCI research references',
        status: 'Active',
        returnedOn: null
      },
      {
        id: 'SLIP-2602',
        bookId: 'BK-201',
        bookTitle: 'The Design of Everyday Things',
        bookCallNo: 'LK-DES-01',
        borrowerName: 'Bilal Mahmood',
        memberId: 'F25-CS-022',
        email: 'f2025cs022@niit.edu.pk',
        loanType: 'Home Loan',
        issueDate: addDays(today, -5),
        dueDate: addDays(today, 9),
        addons: ['Carrel #B4', '24h Alert'],
        notes: 'Usability case study',
        status: 'Active',
        returnedOn: null
      },
      {
        id: 'SLIP-2603',
        bookId: 'BK-401',
        bookTitle: 'The Trial',
        bookCallNo: 'LK-LIT-01',
        borrowerName: 'Hamza Tariq',
        memberId: 'F25-CS-031',
        email: 'f2025cs031@niit.edu.pk',
        loanType: 'Home Loan',
        issueDate: addDays(today, -3),
        dueDate: addDays(today, 11),
        addons: ['Sleeve'],
        notes: 'Literary society reading circle',
        status: 'Active',
        returnedOn: null
      },
      {
        id: 'SLIP-2604',
        bookId: 'BK-101',
        bookTitle: 'Introduction to Algorithms (CLRS)',
        bookCallNo: 'LK-CS-01',
        borrowerName: 'Zainab Raza',
        memberId: 'F25-CS-009',
        email: 'f2025cs009@niit.edu.pk',
        loanType: 'Overnight Reference',
        issueDate: addDays(today, -7),
        dueDate: addDays(today, -5),
        addons: ['24h Alert'],
        notes: 'DSA dynamic programming prep',
        status: 'Returned',
        returnedOn: addDays(today, -5)
      }
    ];

    const waitlist = [
      {
        id: 'WL-01',
        bookId: 'BK-201',
        bookTitle: 'The Design of Everyday Things',
        bookCallNo: 'LK-DES-01',
        borrowerName: 'Usman Farooq',
        memberId: 'F25-CS-041',
        email: 'f2025cs041@niit.edu.pk',
        joinedOn: addDays(today, -1)
      }
    ];

    return { books: books, loans: loans, waitlist: waitlist, cart: [] };
  }

  /* ------------------------------------------------------------------------
     5. DATA LAYER (LibraryStore)
     ------------------------------------------------------------------------ */
  const LibraryStore = {
    books: [],
    loans: [],
    waitlist: [],
    cart: [],

    init: function () {
      const savedBooks = localStorage.getItem(STORAGE_KEYS.books);
      const savedLoans = localStorage.getItem(STORAGE_KEYS.loans);
      const savedWaitlist = localStorage.getItem(STORAGE_KEYS.waitlist);
      const savedCart = localStorage.getItem(STORAGE_KEYS.cart);

      if (savedBooks && savedLoans && savedWaitlist) {
        try {
          this.books = JSON.parse(savedBooks);
          this.loans = JSON.parse(savedLoans);
          this.waitlist = JSON.parse(savedWaitlist);
          this.cart = savedCart ? JSON.parse(savedCart) : [];
          return;
        } catch (err) {
          // Fall through to seed data
        }
      }
      this.resetToSeed();
    },

    save: function () {
      // PHASE 2 HOOK: Replace with jQuery $.ajax() to PHP + MySQL endpoints
      localStorage.setItem(STORAGE_KEYS.books, JSON.stringify(this.books));
      localStorage.setItem(STORAGE_KEYS.loans, JSON.stringify(this.loans));
      localStorage.setItem(STORAGE_KEYS.waitlist, JSON.stringify(this.waitlist));
      localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(this.cart));
    },

    resetToSeed: function () {
      const seed = createSeedData();
      this.books = seed.books;
      this.loans = seed.loans;
      this.waitlist = seed.waitlist;
      this.cart = seed.cart;
      this.save();
    },

    getBookById: function (id) {
      return this.books.find(function (b) { return b.id === id; }) || null;
    },

    isInCart: function (bookId) {
      return this.cart.indexOf(bookId) !== -1;
    },

    hasActiveLoanForMember: function (bookId, memberId) {
      const normalized = memberId.trim().toUpperCase();
      return this.loans.some(function (l) {
        return l.bookId === bookId && l.memberId.toUpperCase() === normalized && l.status !== 'Returned';
      });
    },

    hasDuplicateWaitlist: function (bookId, memberId) {
      const normalized = memberId.trim().toUpperCase();
      return this.waitlist.some(function (w) {
        return w.bookId === bookId && w.memberId.toUpperCase() === normalized;
      });
    },

    countActiveLoansForBook: function (bookId) {
      return this.loans.filter(function (l) {
        return l.bookId === bookId && l.status !== 'Returned';
      }).length;
    },

    countWaitlistForBook: function (bookId) {
      return this.waitlist.filter(function (w) {
        return w.bookId === bookId;
      }).length;
    },

    isDuplicateISBN: function (isbn, ignoreBookId) {
      const clean = isbn.replace(/[-\s]/g, '').toLowerCase();
      return this.books.some(function (b) {
        return b.id !== ignoreBookId && b.isbn.replace(/[-\s]/g, '').toLowerCase() === clean;
      });
    },

    isDuplicateCallNo: function (callNo, ignoreBookId) {
      const clean = callNo.trim().toUpperCase();
      return this.books.some(function (b) {
        return b.id !== ignoreBookId && b.callNo.toUpperCase() === clean;
      });
    }
  };

  /* ------------------------------------------------------------------------
     6. VALIDATORS (Pure JavaScript RegEx Rules)
     ------------------------------------------------------------------------ */
  const REGEX = {
    name: /^[A-Za-z][A-Za-z\s.'-]{2,59}$/,
    memberId: /^[A-Za-z0-9]{2,6}-[A-Za-z0-9]{2,6}(-[A-Za-z0-9]{1,6})?$/,
    email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
    isbn13: /^(97[89])[- ]?\d{1,5}[- ]?\d{1,7}[- ]?\d{1,7}[- ]?\d$/,
    callNo: /^[A-Za-z]{2,4}-[A-Za-z]{2,4}-\d{2,4}$/
  };

  /* ------------------------------------------------------------------------
     7. APPLICATION UI STATE
     ------------------------------------------------------------------------ */
  const CATALOG_CATEGORIES = [
    { key: 'all', label: 'All Stacks' },
    { key: 'trending', label: 'Trending Books' },
    { key: 'Computer Science', label: 'Computer Science' },
    { key: 'Design', label: 'Design & Arch.' },
    { key: 'Philosophy', label: 'Philosophy' },
    { key: 'Literature', label: 'Literature' },
    { key: 'Medicine', label: 'Medicine & Health' },
    { key: 'Personal Growth', label: 'Personal Growth' },
    { key: 'Science', label: 'Science & Physics' },
    { key: 'History', label: 'History & Econ.' }
  ];

  // One trending book selected from each category across the catalog
  const TRENDING_BOOK_IDS = new Set([
    'BK-105', // Computer Science: Designing Data-Intensive Applications
    'BK-201', // Design: The Design of Everyday Things
    'BK-205', // Philosophy: Meditations
    'BK-404', // Literature: 1984
    'BK-503', // Medicine: When Breath Becomes Air
    'BK-601', // Personal Growth: Atomic Habits
    'BK-704', // Science: Sapiens: A Brief History of Humankind
    'BK-804'  // History: Thinking, Fast and Slow
  ]);

  function isTrendingBook(book) {
    return Boolean(book && (book.trending === true || TRENDING_BOOK_IDS.has(book.id)));
  }

  const AppState = {
    selectedBookId: 'BK-101',
    catalogCategory: 'all',
    catalogAvailability: 'all',
    catalogSort: 'callNo',
    catalogQuery: '',
    catalogPage: 1,
    catalogPageSize: 4,
    catalogShowAll: false,
    ledgerTab: 'loans',
    ledgerQuery: '',
    ledgerStatus: 'all',
    pendingDelete: null
  };

  /* ------------------------------------------------------------------------
     8. TOAST NOTIFICATIONS
     ------------------------------------------------------------------------ */
  function showToast(title, message, variant) {
    const cls = variant ? 'toast toast-' + variant : 'toast';
    const $toast = $(
      '<div class="' + cls + '">' +
        '<strong class="toast-title">' + escapeHTML(title) + '</strong>' +
        '<span>' + escapeHTML(message) + '</span>' +
      '</div>'
    );
    $('#toastStack').append($toast);
    $toast.hide().fadeIn(200);

    setTimeout(function () {
      $toast.fadeOut(280, function () {
        $(this).remove();
      });
    }, 4200);
  }

  /* ------------------------------------------------------------------------
     9. COMPUTED LOAN STATUS & FINE LOGIC
     ------------------------------------------------------------------------ */
  function evaluateLoanStatus(loan) {
    if (loan.status === 'Returned') {
      return { label: 'Returned', badgeClass: 'badge-returned', overdueDays: 0, fine: 0 };
    }
    const overdueDays = diffDaysFromToday(loan.dueDate);
    if (overdueDays > 0) {
      return {
        label: 'Overdue',
        badgeClass: 'badge-out',
        overdueDays: overdueDays,
        fine: overdueDays * DAILY_OVERDUE_FINE
      };
    }
    return { label: 'Active', badgeClass: 'badge-available', overdueDays: 0, fine: 0 };
  }

  /* ------------------------------------------------------------------------
     10. RENDERERS
     ------------------------------------------------------------------------ */
  function renderHeroAndMetrics() {
    const totalTitles = LibraryStore.books.length;
    const totalCopies = LibraryStore.books.reduce(function (acc, b) { return acc + Number(b.totalCopies); }, 0);
    const availableCopies = LibraryStore.books.reduce(function (acc, b) { return acc + Number(b.availableCopies); }, 0);

    let activeLoans = 0;
    let overdueLoans = 0;
    LibraryStore.loans.forEach(function (loan) {
      const info = evaluateLoanStatus(loan);
      if (info.label === 'Active') activeLoans++;
      if (info.label === 'Overdue') {
        activeLoans++;
        overdueLoans++;
      }
    });

    const waitlistCount = LibraryStore.waitlist.length;

    $('#heroAvailableText').text(
      availableCopies + ' of ' + totalCopies + ' volumes ready for circulation \u00b7 ' + totalTitles + ' indexed titles'
    );

    $('#metricTitles').text(totalTitles);
    $('#metricAvailable').text(availableCopies);
    $('#metricActiveLoans').text(activeLoans);
    $('#metricAlerts').text(overdueLoans + ' / ' + waitlistCount);
    $('#tabLoansCount').text(LibraryStore.loans.length);
    $('#tabWaitlistCount').text(waitlistCount);
    $('#headerCartCount').text(LibraryStore.cart.length);
  }

  function renderCategoryBoxes() {
    const categories = CATALOG_CATEGORIES;

    const $container = $('#categoryPills').empty();
    categories.forEach(function (cat) {
      const matching = cat.key === 'all'
        ? LibraryStore.books
        : cat.key === 'trending'
          ? LibraryStore.books.filter(isTrendingBook)
          : LibraryStore.books.filter(function (b) { return b.category === cat.key; });

      const fanBooks = cat.key === 'all'
        ? [LibraryStore.books[0], LibraryStore.books[4], LibraryStore.books[12]].filter(Boolean)
        : cat.key === 'trending'
          ? [matching[5], matching[3], matching[6]].filter(Boolean)
          : matching.slice(0, 3);

      const posClasses = ['fan-cover-left', 'fan-cover-center', 'fan-cover-right'];
      let fanHtml = '<div class="category-fan">';
      fanBooks.forEach(function (b, idx) {
        const cls = posClasses[idx] || 'fan-cover-center';
        const cover = escapeHTML(b.coverUrl || getBookCoverUrl(b.isbn));
        fanHtml += '<img src="' + cover + '" alt="" class="fan-cover ' + cls + '" loading="lazy" onerror="this.src=\'' + FALLBACK_COVER_SVG + '\'">';
      });
      fanHtml += '</div>';

      const activeCls = AppState.catalogCategory === cat.key ? ' active' : '';
      $container.append(
        '<button type="button" class="category-box' + activeCls + '" data-category="' + escapeHTML(cat.key) + '">' +
          fanHtml +
          '<span class="category-box-label">' + escapeHTML(cat.label) + '</span>' +
          '<span class="category-box-count">' + matching.length + ' volumes</span>' +
        '</button>'
      );
    });
  }

  function renderCatalogGrid() {
    const query = AppState.catalogQuery.trim().toLowerCase();

    let filtered = LibraryStore.books.filter(function (book) {
      if (AppState.catalogCategory === 'trending') {
        if (!isTrendingBook(book)) return false;
      } else if (AppState.catalogCategory !== 'all' && book.category !== AppState.catalogCategory) {
        return false;
      }
      if (AppState.catalogAvailability === 'available' && book.availableCopies <= 0) {
        return false;
      }
      if (AppState.catalogAvailability === 'out' && book.availableCopies > 0) {
        return false;
      }
      if (query) {
        const haystack = (book.title + ' ' + book.author + ' ' + book.isbn + ' ' + book.callNo + ' ' + book.category).toLowerCase();
        return haystack.indexOf(query) !== -1;
      }
      return true;
    });

    filtered.sort(function (a, b) {
      if (AppState.catalogSort === 'title') return a.title.localeCompare(b.title);
      if (AppState.catalogSort === 'available') return b.availableCopies - a.availableCopies;
      if (AppState.catalogSort === 'year') return Number(b.year) - Number(a.year);
      return a.callNo.localeCompare(b.callNo);
    });

    const activeCatObj = CATALOG_CATEGORIES.find(function (c) { return c.key === AppState.catalogCategory; });
    $('#activeCategoryLabel').text(activeCatObj ? activeCatObj.label : AppState.catalogCategory);

    const totalFiltered = filtered.length;
    const $grid = $('#catalogGrid').empty();
    if (totalFiltered === 0) {
      $('#catalogCountNote').text('Showing 0 of ' + LibraryStore.books.length + ' indexed volumes');
      $('#catalogPagination').addClass('hidden');
      $('#catalogEmptyState').removeClass('hidden');
      return;
    }
    $('#catalogEmptyState').addClass('hidden');

    const totalPages = AppState.catalogShowAll ? 1 : Math.max(1, Math.ceil(totalFiltered / AppState.catalogPageSize));
    if (AppState.catalogPage > totalPages) AppState.catalogPage = totalPages;

    const shelfItems = filtered;
    $grid.toggleClass('catalog-shelf-scroll', !AppState.catalogShowAll);

    $('#catalogCountNote').text(
      AppState.catalogShowAll
        ? 'Showing all ' + totalFiltered + ' indexed volumes'
        : 'Showing ' + totalFiltered + ' indexed volumes (4 per view \u2014 scroll or use Next)'
    );

    const $pagination = $('#catalogPagination');
    if (totalFiltered > AppState.catalogPageSize) {
      $pagination.removeClass('hidden');
      const $pageBtns = $('#catalogPageButtons').empty();
      for (let p = 1; p <= totalPages; p++) {
        const activeCls = (!AppState.catalogShowAll && AppState.catalogPage === p) ? ' active' : '';
        $pageBtns.append(
          '<button type="button" class="page-num-btn' + activeCls + '" data-page="' + p + '">' + p + '</button>'
        );
      }
      $('#catalogPrevPageBtn').prop('disabled', AppState.catalogShowAll || AppState.catalogPage <= 1);
      $('#catalogNextPageBtn').prop('disabled', AppState.catalogShowAll || AppState.catalogPage >= totalPages);
      $('#catalogShowAllBtn').text(AppState.catalogShowAll ? 'Shelf View (' + AppState.catalogPageSize + ')' : 'Show All (' + totalFiltered + ')');
    } else {
      $pagination.addClass('hidden');
    }

    shelfItems.forEach(function (book) {
      const inCart = LibraryStore.isInCart(book.id);
      const coverSrc = escapeHTML(book.coverUrl || getBookCoverUrl(book.isbn));

      let borrowTrioBtn = '';
      if (book.availableCopies <= 0) {
        borrowTrioBtn =
          '<button type="button" class="btn-trio btn-trio-waitlist js-load-circulation" data-book-id="' + escapeHTML(book.id) + '">Waitlist</button>';
      } else if (inCart) {
        borrowTrioBtn =
          '<button type="button" class="btn-trio btn-trio-in-cart js-card-borrow" data-book-id="' + escapeHTML(book.id) + '">&#10003; In Cart</button>';
      } else {
        borrowTrioBtn =
          '<button type="button" class="btn-trio btn-trio-primary js-card-borrow" data-book-id="' + escapeHTML(book.id) + '">Borrow</button>';
      }

      const cardHtml =
        '<article class="book-card js-open-book-details" data-book-id="' + escapeHTML(book.id) + '" tabindex="0" role="button" aria-label="View details for ' + escapeHTML(book.title) + '">' +
          '<div class="book-card-minimal-meta">' +
            '<h3 class="book-title">' + escapeHTML(book.title) + '</h3>' +
            '<p class="book-author-line">' + escapeHTML(book.author) + '</p>' +
          '</div>' +
          '<div class="book-cover-frame">' +
            '<img src="' + coverSrc + '" alt="' + escapeHTML(book.title) + ' cover" class="book-cover-img" loading="lazy" onerror="this.src=\'' + FALLBACK_COVER_SVG + '\'">' +
          '</div>' +
          '<div class="book-action-trio">' +
            '<button type="button" class="btn-trio js-read-book" data-book-id="' + escapeHTML(book.id) + '">Read</button>' +
            '<button type="button" class="btn-trio js-download-book" data-book-id="' + escapeHTML(book.id) + '">Download</button>' +
            borrowTrioBtn +
          '</div>' +
        '</article>';

      $grid.append(cardHtml);
    });

    if (!AppState.catalogShowAll && $grid.length && $grid[0]) {
      const targetLeft = (AppState.catalogPage - 1) * $grid[0].clientWidth;
      $grid[0].scrollLeft = targetLeft;
    }
  }

  function syncCatalogPaginationFromScroll() {
    if (AppState.catalogShowAll) return;
    const gridEl = document.getElementById('catalogGrid');
    if (!gridEl || !gridEl.clientWidth) return;

    const totalPages = $('#catalogPageButtons .page-num-btn').length;
    if (totalPages <= 1) return;

    const pageWidth = gridEl.clientWidth;
    const maxScroll = Math.max(1, gridEl.scrollWidth - pageWidth);
    const currentPage = gridEl.scrollLeft >= maxScroll - 8
      ? totalPages
      : Math.min(totalPages, Math.max(1, Math.round(gridEl.scrollLeft / pageWidth) + 1));

    AppState.catalogPage = currentPage;
    $('#catalogPageButtons .page-num-btn').removeClass('active');
    $('#catalogPageButtons .page-num-btn[data-page="' + currentPage + '"]').addClass('active');
    $('#catalogPrevPageBtn').prop('disabled', currentPage <= 1);
    $('#catalogNextPageBtn').prop('disabled', currentPage >= totalPages);
  }

  function scrollCatalogToPage(page) {
    const gridEl = document.getElementById('catalogGrid');
    if (!gridEl) return;
    const totalPages = Math.max(1, $('#catalogPageButtons .page-num-btn').length);
    const targetPage = Math.min(totalPages, Math.max(1, page));
    AppState.catalogPage = targetPage;
    gridEl.scrollTo({
      left: (targetPage - 1) * gridEl.clientWidth,
      behavior: 'smooth'
    });
    syncCatalogPaginationFromScroll();
  }

  function enableMouseDragScroll(selector) {
    const el = document.querySelector(selector);
    if (!el) return;

    let isDown = false;
    let hasDragged = false;
    let startX = 0;
    let startScrollLeft = 0;

    el.addEventListener('mousedown', function (e) {
      if (e.button !== 0) return;
      if ($(e.target).closest('button, a, input, select').length) return;
      isDown = true;
      hasDragged = false;
      startX = e.pageX;
      startScrollLeft = el.scrollLeft;
      el.classList.add('is-dragging');
    });

    window.addEventListener('mousemove', function (e) {
      if (!isDown) return;
      const dx = e.pageX - startX;
      if (Math.abs(dx) > 5) {
        hasDragged = true;
        el.scrollLeft = startScrollLeft - dx;
      }
    });

    window.addEventListener('mouseup', function () {
      if (!isDown) return;
      isDown = false;
      el.classList.remove('is-dragging');
    });

    el.addEventListener('click', function (e) {
      if (hasDragged) {
        e.preventDefault();
        e.stopPropagation();
        hasDragged = false;
      }
    }, true);
  }

  function openBookDetailsModal(bookId) {
    const book = LibraryStore.getBookById(bookId);
    if (!book) return;

    const waitCount = LibraryStore.countWaitlistForBook(book.id);
    const inCart = LibraryStore.isInCart(book.id);
    const coverSrc = book.coverUrl || getBookCoverUrl(book.isbn);

    let badgeText = 'Available';
    let badgeCls = 'status-badge badge-available';
    if (book.availableCopies === 0) {
      badgeText = waitCount > 0 ? 'Waitlist (' + waitCount + ')' : 'Checked Out';
      badgeCls = 'status-badge badge-out';
    } else if (book.availableCopies === 1) {
      badgeText = 'Last Copy';
      badgeCls = 'status-badge badge-low';
    }

    $('#detailsBookKicker').text('').addClass('hidden');
    $('#detailsBookTitle').text(book.title);
    $('#detailsBookCover').attr('src', coverSrc).attr('alt', book.title + ' cover');
    $('#detailsStatusBadge').attr('class', badgeCls).text(badgeText);
    $('#detailsBookAuthor').text(book.author + ' \u00b7 ' + book.year + ' \u00b7 ' + book.publisher);
    $('#detailsBookSynopsis').text(book.synopsis);
    $('#detailsBookIsbn').text(book.isbn);
    $('#detailsBookShelf').text(book.shelf);
    $('#detailsBookCopies').text(book.availableCopies + ' / ' + book.totalCopies);

    const $borrowBtn = $('#detailsBorrowBtn').attr('data-book-id', book.id);
    $borrowBtn.removeClass('btn-trio-primary btn-trio-in-cart btn-trio-waitlist');
    if (book.availableCopies <= 0) {
      $borrowBtn.addClass('btn-trio-waitlist').text('Join Waitlist');
    } else if (inCart) {
      $borrowBtn.addClass('btn-trio-in-cart').text('\u2713 In Cart');
    } else {
      $borrowBtn.addClass('btn-trio-primary').text('Borrow');
    }

    $('#detailsReadBtn, #detailsDownloadBtn, #detailsEditBtn, #detailsDeleteBtn').attr('data-book-id', book.id);
    $('#bookDetailsModal').removeClass('hidden').hide().fadeIn(180);
  }

  function openCartDrawer() {
    renderReadingCart();
    $('#cartDrawerBackdrop').removeClass('hidden').hide().fadeIn(160);
    $('#cartDrawer').removeClass('hidden').css('display', 'flex');
  }

  function closeCartDrawer() {
    $('#cartDrawer, #cartDrawerBackdrop').fadeOut(150, function () {
      $(this).addClass('hidden');
    });
  }

  function renderReadingCart() {
    LibraryStore.cart = LibraryStore.cart.filter(function (id) {
      const b = LibraryStore.getBookById(id);
      return b && b.availableCopies > 0;
    });

    const count = LibraryStore.cart.length;
    $('#cartCount').text(count);
    $('#headerCartCount').text(count);
    $('#cartSummaryCount').text(count + ' / ' + MAX_CART_ITEMS);

    const $itemsWrap = $('#cartTableWrap').empty();
    if (count === 0) {
      $itemsWrap.addClass('hidden');
      $('#cartEmptyMsg').removeClass('hidden');
      $('#clearCartBtn').prop('disabled', true).css('opacity', 0.45);
      $('#proceedCartBtn').prop('disabled', true).css('opacity', 0.45);
      return;
    }

    $itemsWrap.removeClass('hidden');
    $('#cartEmptyMsg').addClass('hidden');
    $('#clearCartBtn').prop('disabled', false).css('opacity', 1);
    $('#proceedCartBtn').prop('disabled', false).css('opacity', 1);

    LibraryStore.cart.forEach(function (bookId) {
      const book = LibraryStore.getBookById(bookId);
      if (!book) return;
      const coverSrc = escapeHTML(book.coverUrl || getBookCoverUrl(book.isbn));
      $itemsWrap.append(
        '<div class="cart-drawer-item">' +
          '<img src="' + coverSrc + '" alt="' + escapeHTML(book.title) + '" class="cart-item-thumb" onerror="this.src=\'' + FALLBACK_COVER_SVG + '\'">' +
          '<div class="cart-item-info">' +
            '<span class="cart-table-title">' + escapeHTML(book.title) + '</span>' +
            '<span class="cart-table-author">' + escapeHTML(book.author) + ' &middot; ' + escapeHTML(book.callNo) + '</span>' +
          '</div>' +
          '<button type="button" class="cart-item-remove-x js-remove-cart-item" data-book-id="' + escapeHTML(book.id) + '" aria-label="Remove ' + escapeHTML(book.title) + '">&times;</button>' +
        '</div>'
      );
    });
  }

  function renderAll() {
    renderHeroAndMetrics();
    renderCategoryBoxes();
    renderCatalogGrid();
    renderReadingCart();
  }

  // Read & Download modals
  function openReaderModal(bookId) {
    const book = LibraryStore.getBookById(bookId);
    if (!book) return;

    if (hasLiveBackend()) {
      window.LabkafkaApi.logActivity('read', book.id, 'Opened reader for "' + book.title + '"');
    }

    $('#readerKicker').text('').addClass('hidden');
    $('#readerModalTitle').text(book.title);
    $('#readerCoverImg')
      .attr('src', book.coverUrl || getBookCoverUrl(book.isbn))
      .attr('alt', book.title + ' cover')
      .off('error')
      .on('error', function () { this.src = FALLBACK_COVER_SVG; });

    $('#readerMetaLine').html(
      '<strong>' + escapeHTML(book.author) + '</strong><br>' +
      escapeHTML(book.publisher) + ' (' + escapeHTML(book.year) + ')<br>' +
      'ISBN: ' + escapeHTML(book.isbn) + '<br>' +
      'Shelf: ' + escapeHTML(book.shelf) + ' (' + escapeHTML(book.availableCopies) + '/' + escapeHTML(book.totalCopies) + ' avail)'
    );

    $('#readerSynopsis').text(book.synopsis);

    const defaultThemes = [
      'Core Foundations & Historical Context (' + book.category + ')',
      'Key Concepts, Frameworks & Analytical Methods by ' + book.author,
      'Recommended Reading Notes & Seminar Discussion Guide \u2014 LABKAFKA Archive'
    ];
    const $themes = $('#readerThemes').empty();
    defaultThemes.forEach(function (t) {
      $themes.append('<li>' + escapeHTML(t) + '</li>');
    });

    $('#readerBorrowBtn')
      .text(book.availableCopies > 0 ? (LibraryStore.isInCart(book.id) ? '\u2713 In Reading Cart' : 'Borrow / Add to Cart') : 'Join Waitlist Queue')
      .off('click')
      .on('click', function () {
        closeModal('readerModal');
        if (book.availableCopies > 0) {
          if (!LibraryStore.isInCart(book.id)) toggleCartBook(book.id);
        } else {
          jumpToCirculationWithBook(book.id);
        }
      });

    $('#readerDownloadBtn')
      .off('click')
      .on('click', function () {
        downloadBookDossier(book.id);
      });

    $('#readerModal').removeClass('hidden').css('display', 'flex');
  }

  function downloadBookDossier(bookId) {
    const book = LibraryStore.getBookById(bookId);
    if (!book) return;

    if (hasLiveBackend()) {
      window.LabkafkaApi.logActivity('download', book.id, 'Downloaded dossier for "' + book.title + '"');
    }

    const content = [
      '============================================================',
      'LABKAFKA ARCHIVAL LIBRARY \u2014 DIGITAL STUDY DOSSIER',
      '============================================================',
      'Title      : ' + book.title,
      'Author     : ' + book.author,
      'Call No.   : ' + book.callNo,
      'Category   : ' + book.category,
      'ISBN-13    : ' + book.isbn,
      'Publisher  : ' + book.publisher + ' (' + book.year + ')',
      'Shelf Bay  : ' + book.shelf,
      'Copies     : ' + book.availableCopies + ' of ' + book.totalCopies + ' available',
      '------------------------------------------------------------',
      'EDITORIAL SYNOPSIS:',
      book.synopsis,
      '------------------------------------------------------------',
      'Generated client-side by LABKAFKA Library Archive.',
      '============================================================'
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = book.callNo.toLowerCase() + '-' + book.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) + '.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast('Dossier Downloaded', 'Saved offline study sheet for "' + book.title + '".');
  }

  /* ------------------------------------------------------------------------
     11. CART ACTIONS
     ------------------------------------------------------------------------ */
  function toggleCartBook(bookId) {
    const book = LibraryStore.getBookById(bookId);
    if (!book) return;

    const idx = LibraryStore.cart.indexOf(bookId);
    if (idx !== -1) {
      LibraryStore.cart.splice(idx, 1);
      LibraryStore.save();
      renderAll();
      showToast('Removed from Cart', '"' + book.title + '" removed from Reading Cart.', 'warn');
      return;
    }

    if (book.availableCopies <= 0) {
      jumpToCirculationWithBook(bookId);
      return;
    }

    if (LibraryStore.cart.length >= MAX_CART_ITEMS) {
      showToast('Cart Limit Reached', 'Maximum ' + MAX_CART_ITEMS + ' volumes allowed per circulation checkout.', 'warn');
      return;
    }

    LibraryStore.cart.push(bookId);
    LibraryStore.save();
    renderAll();
    showToast('Added to Reading Cart', '"' + book.title + '" queued in your Reading Cart (' + LibraryStore.cart.length + '/' + MAX_CART_ITEMS + ').');
  }

  // Form validation helper
  function setFieldError(inputSelector, errSelector, message) {
    if (message) {
      $(inputSelector).addClass('is-invalid');
      $(errSelector).text(message);
      return false;
    }
    $(inputSelector).removeClass('is-invalid');
    $(errSelector).text('');
    return true;
  }

  /* ------------------------------------------------------------------------
     13. BOOK MODAL (ADD / EDIT CATALOG CRUD + DUPLICATE ISBN GUARD)
     ------------------------------------------------------------------------ */
  function openBookModal(bookId) {
    $('#bookForm')[0].reset();
    $('#bookForm .is-invalid').removeClass('is-invalid');
    $('#bookForm .field-error').text('');

    if (bookId) {
      const book = LibraryStore.getBookById(bookId);
      if (!book) return;
      $('#editBookId').val(book.id);
      $('#bookModalKicker').text('EDIT CATALOG RECORD \u00b7 ' + book.callNo).removeClass('hidden');
      $('#bookModalTitle').text('Update Archival Volume');
      $('#saveBookBtn').html('Update volume &rarr;');

      $('#bookTitle').val(book.title);
      $('#bookAuthor').val(book.author);
      $('#bookIsbn').val(book.isbn);
      $('#bookCallNo').val(book.callNo);
      $('#bookCategory').val(book.category);
      $('#bookYear').val(book.year);
      $('#bookCopies').val(book.totalCopies);
      $('#bookShelf').val(book.shelf);
      $('#bookPublisher').val(book.publisher);
      $('#bookDesc').val(book.synopsis);
    } else {
      $('#editBookId').val('');
      $('#bookModalKicker').text('').addClass('hidden');
      $('#bookModalTitle').text('Add New Volume to Archive');
      $('#saveBookBtn').html('Save volume &rarr;');
      $('#bookCategory').val('');
      $('#bookYear').val('');
      $('#bookCopies').val('');
    }

    const $bookModal = $('#bookModal');
    $bookModal.removeClass('hidden').css('display', 'flex');
    $('#bookTitle').focus();
  }

  function handleBookSave(event) {
    event.preventDefault();

    const editId = $('#editBookId').val();
    const title = $('#bookTitle').val().trim();
    const author = $('#bookAuthor').val().trim();
    const isbn = $('#bookIsbn').val().trim();
    const callNo = $('#bookCallNo').val().trim().toUpperCase();
    const category = $('#bookCategory').val();
    const year = Number($('#bookYear').val());
    const totalCopies = Number($('#bookCopies').val());
    const shelf = $('#bookShelf').val().trim();
    const publisher = $('#bookPublisher').val().trim() || 'LABKAFKA Archive';
    const synopsis = $('#bookDesc').val().trim();

    let valid = true;
    valid = setFieldError('#bookTitle', '#errBookTitle', title.length >= 2 ? '' : 'Enter a book title (min 2 characters).') && valid;
    valid = setFieldError('#bookAuthor', '#errBookAuthor', author.length >= 3 ? '' : 'Enter the author name.') && valid;

    if (!REGEX.isbn13.test(isbn)) {
      valid = setFieldError('#bookIsbn', '#errBookIsbn', 'Enter valid ISBN-13 (e.g. 978-0-8052-1106-1).') && valid;
    } else if (LibraryStore.isDuplicateISBN(isbn, editId)) {
      valid = setFieldError('#bookIsbn', '#errBookIsbn', 'Duplicate ISBN Guard: This ISBN-13 already exists in LABKAFKA.') && valid;
    } else {
      setFieldError('#bookIsbn', '#errBookIsbn', '');
    }

    if (!REGEX.callNo.test(callNo)) {
      valid = setFieldError('#bookCallNo', '#errBookCallNo', 'Use format like LK-LIT-10 or LK-CS-15.') && valid;
    } else if (LibraryStore.isDuplicateCallNo(callNo, editId)) {
      valid = setFieldError('#bookCallNo', '#errBookCallNo', 'Duplicate Call Number already assigned.') && valid;
    } else {
      setFieldError('#bookCallNo', '#errBookCallNo', '');
    }

    valid = setFieldError('#bookCategory', '#errBookCategory', category ? '' : 'Select a category.') && valid;
    valid = setFieldError('#bookYear', '#errBookYear', year >= 1450 && year <= 2026 ? '' : 'Year must be 1450\u20132026.') && valid;
    valid = setFieldError('#bookCopies', '#errBookCopies', totalCopies >= 1 && totalCopies <= 50 ? '' : 'Copies must be 1â€“50.') && valid;
    valid = setFieldError('#bookShelf', '#errBookShelf', shelf.length >= 2 ? '' : 'Enter shelf location (e.g. Bay C-05).') && valid;
    valid = setFieldError('#bookDesc', '#errBookDesc', synopsis.length >= 10 ? '' : 'Enter a short synopsis (min 10 chars).') && valid;

    if (!valid) {
      showToast('Catalog Validation Error', 'Please fix the highlighted fields.', 'danger');
      return;
    }

    if (editId) {
      const existing = LibraryStore.getBookById(editId);
      const activeLoanCount = LibraryStore.countActiveLoansForBook(editId);
      if (totalCopies < activeLoanCount) {
        setFieldError('#bookCopies', '#errBookCopies', 'Cannot set below ' + activeLoanCount + ' currently issued copy(s).');
        return;
      }

      const applyLocalUpdate = function (serverBook) {
        existing.title = serverBook ? serverBook.title : title;
        existing.author = serverBook ? serverBook.author : author;
        existing.isbn = serverBook ? serverBook.isbn : isbn;
        existing.callNo = serverBook ? serverBook.callNo : callNo;
        existing.category = serverBook ? serverBook.category : category;
        existing.year = serverBook ? serverBook.year : year;
        existing.totalCopies = serverBook ? serverBook.totalCopies : totalCopies;
        existing.availableCopies = serverBook ? serverBook.availableCopies : (totalCopies - activeLoanCount);
        existing.shelf = serverBook ? serverBook.shelf : shelf;
        existing.publisher = serverBook ? serverBook.publisher : publisher;
        existing.synopsis = serverBook ? serverBook.synopsis : synopsis;

        LibraryStore.save();
        closeModal('bookModal');
        renderAll();
        showToast('Volume Updated', '"' + existing.title + '" (' + existing.callNo + ') updated in the archive.');
      };

      if (hasLiveBackend()) {
        window.LabkafkaApi.updateBook({
          id: editId,
          callNo: callNo,
          title: title,
          author: author,
          isbn: isbn,
          category: category,
          year: year,
          publisher: publisher,
          shelf: shelf,
          totalCopies: totalCopies,
          synopsis: synopsis
        }).then(function (res) {
          if (!res || !res.ok) {
            showToast('Update Failed', (res && res.error) || 'Could not update book on server.', 'danger');
            return;
          }
          applyLocalUpdate(res.book);
        });
        return;
      }

      applyLocalUpdate(null);
    } else {
      const applyLocalAdd = function (bookToAdd) {
        LibraryStore.books.push(bookToAdd);
        LibraryStore.save();
        closeModal('bookModal');
        renderAll();
        showToast('Volume Cataloged', '"' + bookToAdd.title + '" (' + bookToAdd.callNo + ') added with ' + bookToAdd.totalCopies + ' copies.');
      };

      if (hasLiveBackend()) {
        window.LabkafkaApi.createBook({
          callNo: callNo,
          title: title,
          author: author,
          isbn: isbn,
          category: category,
          year: year,
          publisher: publisher,
          shelf: shelf,
          totalCopies: totalCopies,
          synopsis: synopsis
        }).then(function (res) {
          if (!res || !res.ok || !res.book) {
            showToast('Save Failed', (res && res.error) || 'Could not save book to server.', 'danger');
            return;
          }
          applyLocalAdd(res.book);
        });
        return;
      }

      applyLocalAdd({
        id: 'BK-' + String(Date.now()).slice(-4),
        callNo: callNo,
        title: title,
        author: author,
        isbn: isbn,
        category: category,
        year: year,
        publisher: publisher,
        shelf: shelf,
        totalCopies: totalCopies,
        availableCopies: totalCopies,
        synopsis: synopsis
      });
    }
  }

  /* ------------------------------------------------------------------------
     14. LIBRARIAN PIN-PROTECTED DELETION SAFEGUARD
     ------------------------------------------------------------------------ */
  function openPinDeleteModal(type, id) {
    let label = '';
    let blockedMsg = '';

    if (type === 'book') {
      const book = LibraryStore.getBookById(id);
      if (!book) return;
      label = 'catalog volume "' + book.title + '" (' + book.callNo + ')';
      const activeCount = LibraryStore.countActiveLoansForBook(id);
      if (activeCount > 0) {
        blockedMsg = 'Integrity Lock: "' + book.title + '" currently has ' + activeCount + ' active unreturned loan(s). Process returns in the Circulation Ledger before deleting this volume.';
      }
    } else if (type === 'loan') {
      const loan = LibraryStore.loans.find(function (l) { return l.id === id; });
      if (!loan) return;
      label = 'circulation record ' + loan.id + ' (' + loan.bookTitle + ' \u2014 ' + loan.borrowerName + ')';
    } else if (type === 'waitlist') {
      const w = LibraryStore.waitlist.find(function (x) { return x.id === id; });
      if (!w) return;
      label = 'waitlist request for "' + w.bookTitle + '" by ' + w.borrowerName;
    }

    AppState.pendingDelete = { type: type, id: id, label: label };
    $('#pinTargetDesc').text('You are requesting permanent removal of ' + label + '.');
    $('#librarianPinInput').val('').removeClass('is-invalid');
    $('#errLibrarianPin').text('');

    if (blockedMsg) {
      $('#pinBlockedAlert').removeClass('hidden').text(blockedMsg);
      $('#librarianPinInput').prop('disabled', true);
      $('#confirmPinDeleteBtn').prop('disabled', true).css('opacity', 0.45);
    } else {
      $('#pinBlockedAlert').addClass('hidden').text('');
      $('#librarianPinInput').prop('disabled', false);
      $('#confirmPinDeleteBtn').prop('disabled', false).css('opacity', 1);
    }

    $('#pinModal').removeClass('hidden').hide().fadeIn(180);
    if (!blockedMsg) $('#librarianPinInput').focus();
  }

  function handlePinConfirm(event) {
    event.preventDefault();
    if (!AppState.pendingDelete) return;

    const enteredPin = $('#librarianPinInput').val().trim();
    const target = AppState.pendingDelete;

    function triggerPinError(msg) {
      $('#librarianPinInput').addClass('is-invalid');
      $('#errLibrarianPin').text(msg || 'Incorrect Librarian PIN. Authorization denied.');
      $('#pinModal .modal-card').removeClass('shake');
      void $('#pinModal .modal-card')[0].offsetWidth;
      $('#pinModal .modal-card').addClass('shake');
    }

    function finalizeDelete() {
      if (target.type === 'book') {
        LibraryStore.books = LibraryStore.books.filter(function (b) { return b.id !== target.id; });
        LibraryStore.waitlist = LibraryStore.waitlist.filter(function (w) { return w.bookId !== target.id; });
        LibraryStore.cart = LibraryStore.cart.filter(function (cid) { return cid !== target.id; });
      } else if (target.type === 'loan') {
        const loan = LibraryStore.loans.find(function (l) { return l.id === target.id; });
        if (loan && loan.status !== 'Returned') {
          const book = LibraryStore.getBookById(loan.bookId);
          if (book) {
            book.availableCopies = Math.min(book.totalCopies, book.availableCopies + 1);
          }
        }
        LibraryStore.loans = LibraryStore.loans.filter(function (l) { return l.id !== target.id; });
      } else if (target.type === 'waitlist') {
        LibraryStore.waitlist = LibraryStore.waitlist.filter(function (w) { return w.id !== target.id; });
      }

      LibraryStore.save();
      AppState.pendingDelete = null;
      closeModal('pinModal');
      renderAll();
      showToast('Authorized Deletion Complete', 'Removed ' + target.label + '.', 'warn');
    }

    if (!enteredPin) {
      triggerPinError('Enter the 4-digit Librarian PIN.');
      return;
    }

    if (target.type === 'book' && hasLiveBackend()) {
      window.LabkafkaApi.deleteBook(target.id, enteredPin).then(function (res) {
        if (!res || !res.ok) {
          triggerPinError((res && res.error) || 'Incorrect Librarian PIN. Authorization denied.');
          return;
        }
        finalizeDelete();
      });
      return;
    }

    triggerPinError('Connect the live PHP backend to verify Librarian PIN securely.');
  }

  const FOOTER_INFO_TOPICS = {
    vision: {
      kicker: 'ABOUT \u00b7 VISION',
      title: 'Our Vision',
      quote: '"A good book is like a new friend waiting on the shelf."',
      paragraphs: [
        'We want every student to find great books fast and without any trouble.',
        'LABKAFKA Archive keeps old classics and new favorites ready for anyone who wants to read and learn.'
      ],
      actionLabel: 'Explore Catalog',
      actionTarget: '#catalog'
    },
    loanPolicy: {
      kicker: 'ABOUT \u00b7 LOAN POLICY',
      title: 'Loan Policy',
      quote: '"Take care of the book, bring it back on time, and let someone else enjoy it next."',
      paragraphs: [
        'Students can borrow up to 3 books at a time for 14 days (teachers get 30 days).',
        'If a book is already checked out, join the waitlist and we will save it for you as soon as it comes back.'
      ],
      actionLabel: 'Browse Catalog',
      actionTarget: '#catalog'
    },
    volunteer: {
      kicker: 'CONTRIBUTE \u00b7 VOLUNTEER',
      title: 'Volunteer With Us',
      quote: '"Many hands make the library a better place for everyone."',
      paragraphs: [
        'Love books? You can help sort new arrivals, keep shelves neat, and guide new visitors.',
        'Visit the front desk or email desk@labkafka.edu.pk to join our student helper team.'
      ],
      actionLabel: 'Email Volunteer Team',
      actionHref: 'mailto:desk@labkafka.edu.pk?subject=Library%20Volunteer'
    },
    aboutUs: {
      kicker: 'SUPPORT \u00b7 ABOUT US',
      title: 'About LABKAFKA Archive',
      quote: '"Made for readers, by readers at NASTP Institute of Information Technology."',
      paragraphs: [
        'LABKAFKA Archive is a simple library space where you can search books, read quick summaries, and borrow copies.',
        'Everything you need to track your books and reading list is right here in one place.'
      ],
      actionLabel: 'Browse Books',
      actionTarget: '#catalog'
    },
    support: {
      kicker: 'SUPPORT \u00b7 HELP DESK',
      title: 'Reader Support',
      quote: '"Lost or stuck? Just ask—we are happy to help."',
      paragraphs: [
        'Have a question about a borrowed book, a missing page, or your account?',
        'Send an email to desk@labkafka.edu.pk or stop by the library desk during school hours.'
      ],
      actionLabel: 'Email Support',
      actionHref: 'mailto:desk@labkafka.edu.pk'
    },
    subjects: {
      kicker: 'DISCOVER \u00b7 SUBJECTS',
      title: 'Browse by Subject',
      quote: '"Every subject opens a brand new world."',
      paragraphs: [
        'Pick from Literature, Computer Science, History, Economics, Philosophy, and Science.',
        'Click the subject tabs in the catalog to jump straight to the topic you like.'
      ],
      actionLabel: 'Open Subjects',
      actionTarget: '#catalog'
    },
    trending: {
      kicker: 'DISCOVER \u00b7 TRENDING',
      title: 'Trending Volumes',
      quote: '"See what everyone on campus is reading this week."',
      paragraphs: [
        'Check out the most borrowed and most popular books in our library right now.',
        'These are great picks for your weekend reading or next class project.'
      ],
      actionLabel: 'See Catalog',
      actionTarget: '#catalog'
    },
    libraryExplorer: {
      kicker: 'DISCOVER \u00b7 LIBRARY EXPLORER',
      title: 'Library Explorer',
      quote: '"Take a slow walk through the shelves and see what catches your eye."',
      paragraphs: [
        'Look through our whole collection by author, shelf code, or whether a book is in stock.',
        'Click any book card to read a short summary or save it to your reading cart.'
      ],
      actionLabel: 'Start Exploring',
      actionTarget: '#catalog'
    },
    lists: {
      kicker: 'DISCOVER \u00b7 LISTS',
      title: 'Your Reading Lists',
      quote: '"Save a book today, read it tomorrow."',
      paragraphs: [
        'Your Reading Cart works just like your personal book list.',
        'Save the books you want to read later, check them anytime, and borrow them together.'
      ],
      actionLabel: 'Open Reading Cart',
      actionAction: 'openCart'
    },
    bookTalks: {
      kicker: 'DISCOVER \u00b7 BOOK TALKS',
      title: 'Campus Book Talks',
      quote: '"A good story is even more fun when you talk about it with friends."',
      paragraphs: [
        'Join friendly campus meetups where students and teachers share favorite chapters and cool ideas.',
        'Ask at the front desk for this month\'s Book Talk dates.'
      ],
      actionLabel: 'Explore Books',
      actionTarget: '#catalog'
    },
    advancedSearch: {
      kicker: 'DISCOVER \u00b7 ADVANCED SEARCH',
      title: 'Advanced Search',
      quote: '"Find the exact book you want in just a few seconds."',
      paragraphs: [
        'Type a book title, author name, ISBN, or topic right into the search bar.',
        'Use the shelf filters with your search to see which books are ready to borrow right now.'
      ],
      actionLabel: 'Go to Search',
      actionTarget: '#catalogSearch'
    }
  };

  function openInfoModal(topicKey) {
    const data = FOOTER_INFO_TOPICS[topicKey];
    if (!data) return;

    $('#infoModalTitle').text(data.title);
    $('#infoModalQuote').text(data.quote).toggle(Boolean(data.quote));

    const bodyHtml = data.paragraphs.map(function (p) {
      return '<p>' + escapeHTML(p) + '</p>';
    }).join('');
    $('#infoModalBody').html(bodyHtml);

    const $actionBtn = $('#infoModalActionBtn');
    $actionBtn.off('click');
    if (data.actionLabel) {
      $actionBtn.text(data.actionLabel).removeClass('hidden').on('click', function () {
        closeModal('infoModal');
        if (data.actionHref) {
          window.location.href = data.actionHref;
        } else if (data.actionAction === 'openCart') {
          openCartDrawer();
        } else if (data.actionTarget) {
          const $target = $(data.actionTarget);
          if ($target.length) {
            $('html, body').animate({ scrollTop: $target.offset().top - 80 }, 300, function () {
              if ($target.is('input, select, textarea')) {
                $target.trigger('focus');
              }
            });
          }
        }
      });
    } else {
      $actionBtn.addClass('hidden');
    }

    $('#infoModal').removeClass('hidden').hide().fadeIn(180);
  }

  function closeModal(modalId) {
    $('#' + modalId).fadeOut(280, function () {
      $(this).addClass('hidden').removeClass('login-checkout-centered').css('display', '');
    });
  }

  // Quick borrow helper
  function jumpToCirculationWithBook(bookId) {
    const book = LibraryStore.getBookById(bookId);
    if (!book) return;
    if (book.availableCopies > 0) {
      if (!LibraryStore.isInCart(bookId)) {
        toggleCartBook(bookId);
      }
      openCartDrawer();
    } else {
      showToast('Waitlist Item', '"' + book.title + '" is currently checked out.', 'warn');
    }
  }

  // Event listeners & startup
  $(document).ready(function () {
    LibraryStore.init();
    $('#issueDate').val(todayISO());
    renderAll();

    // Auth State (Google Sign-In Session)
    function loadAuthUser() {
      try {
        const raw = localStorage.getItem(STORAGE_KEYS.auth);
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        return null;
      }
    }

    function saveAuthUser(user) {
      if (user) {
        localStorage.setItem(STORAGE_KEYS.auth, JSON.stringify(user));
      } else {
        localStorage.removeItem(STORAGE_KEYS.auth);
      }
    }

    function renderAuthUI() {
      const user = loadAuthUser();
      if (user && user.email) {
        $('#headerLoginBtn').addClass('hidden');
        $('#headerUserWrap').removeClass('hidden');
        const initialChar = (user.name || user.email).charAt(0).toUpperCase();
        const $avatar = $('#headerUserInitial');
        if (user.picture && /^https:\/\//i.test(user.picture)) {
          $avatar.html(
            '<img src="' + escapeHTML(user.picture) + '" alt="' + escapeHTML(user.name || 'User') + '" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover;border-radius:50%;display:block;">'
          );
          $avatar.find('img').on('error', function () {
            $avatar.text(initialChar);
          });
        } else {
          $avatar.text(initialChar);
        }
        $('#headerUserName').text(user.name || user.email.split('@')[0]);
        $('#userMenuFullName').text(user.name || 'Google Patron');
        $('#userMenuEmail').text(user.email);
      } else {
        $('#headerUserWrap').addClass('hidden');
        $('#headerUserMenu').addClass('hidden');
        $('#headerLoginBtn').removeClass('hidden');
      }
    }

    let pendingCheckoutAfterLogin = false;

    function closeHeaderMenus() {
      pendingCheckoutAfterLogin = false;
      $('#browseDropdownMenu, #headerDrawerMenu, #headerUserMenu, #loginModal')
        .addClass('hidden')
        .removeClass('login-checkout-centered')
        .css('display', '');
      $('#browseDropdownBtn, #navToggle, #headerUserBtn, #headerLoginBtn').attr('aria-expanded', 'false');
    }

    renderAuthUI();

    // Browse Dropdown Toggle
    $('#browseDropdownBtn').on('click', function (e) {
      e.stopPropagation();
      const isHidden = $('#browseDropdownMenu').hasClass('hidden');
      closeHeaderMenus();
      if (isHidden) {
        $('#browseDropdownMenu').removeClass('hidden');
        $(this).attr('aria-expanded', 'true');
      }
    });

    // Hamburger Drawer Menu Toggle
    $('#navToggle').on('click', function (e) {
      e.stopPropagation();
      const isHidden = $('#headerDrawerMenu').hasClass('hidden');
      closeHeaderMenus();
      if (isHidden) {
        $('#headerDrawerMenu').removeClass('hidden');
        $(this).attr('aria-expanded', 'true');
      }
    });

    // User Account Menu Toggle
    $('#headerUserBtn').on('click', function (e) {
      e.stopPropagation();
      const isHidden = $('#headerUserMenu').hasClass('hidden');
      closeHeaderMenus();
      if (isHidden) {
        $('#headerUserMenu').removeClass('hidden');
        $(this).attr('aria-expanded', 'true');
      }
    });

    $(document).on('click', function () {
      closeHeaderMenus();
    });

    $('#browseDropdownMenu, #headerDrawerMenu, #headerUserMenu').on('click', function (e) {
      e.stopPropagation();
    });

    $('.nav-link, .dropdown-item').on('click', function () {
      if (!$(this).hasClass('nav-dropdown-trigger')) {
        closeHeaderMenus();
      }
    });

    $('#headerCartBtn, #drawerCartBtn').on('click', function () {
      closeHeaderMenus();
      openCartDrawer();
    });

    $('#browseAllStacksBtn').on('click', function () {
      closeHeaderMenus();
      AppState.catalogCategory = 'all';
      AppState.catalogAvailability = 'all';
      AppState.catalogSort = 'callNo';
      AppState.catalogPage = 1;
      $('#availabilityFilter').val('all');
      $('#sortCatalog').val('callNo');
      renderCategoryBoxes();
      renderCatalogGrid();
      $('html, body').animate({ scrollTop: $('#catalog').offset().top - 72 }, 420);
    });

    $('#browseTrendingBtn, #headerDrawerMenu .js-drawer-trending').on('click', function () {
      closeHeaderMenus();
      AppState.catalogCategory = 'trending';
      AppState.catalogAvailability = 'all';
      AppState.catalogSort = 'callNo';
      AppState.catalogPage = 1;
      $('#availabilityFilter').val('all');
      $('#sortCatalog').val('callNo');
      renderCategoryBoxes();
      renderCatalogGrid();
      $('html, body').animate({ scrollTop: $('#catalog').offset().top - 72 }, 420);
    });

    $('#headerDrawerMenu').on('click', '.js-drawer-category', function () {
      const category = $(this).attr('data-category');
      closeHeaderMenus();
      AppState.catalogCategory = category;
      AppState.catalogAvailability = 'all';
      AppState.catalogPage = 1;
      $('#availabilityFilter').val('all');
      renderCategoryBoxes();
      renderCatalogGrid();
      $('html, body').animate({ scrollTop: $('#catalog').offset().top - 72 }, 420);
    });

    // Header Search Sync with Catalog Search
    $('#headerSearchInput').on('input', function () {
      const val = $(this).val();
      AppState.catalogQuery = val;
      $('#catalogSearch').val(val);
      renderCatalogGrid();
    });

    $('#headerSearchForm').on('submit', function (e) {
      e.preventDefault();
      const val = $('#headerSearchInput').val();
      AppState.catalogQuery = val;
      $('#catalogSearch').val(val);
      renderCatalogGrid();
      $('html, body').animate({ scrollTop: $('#catalog').offset().top - 72 }, 420);
    });

    function parseJwtPayload(token) {
      try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(atob(base64).split('').map(function (c) {
          return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        }).join(''));
        return JSON.parse(jsonPayload);
      } catch (e) {
        return null;
      }
    }

    function hasConfiguredGoogleClientId() {
      return GOOGLE_CLIENT_ID && GOOGLE_CLIENT_ID.indexOf('YOUR_GOOGLE_CLIENT_ID') === -1;
    }

    function syncMyBooksFromBackend() {
      if (!hasLiveBackend() || !window.LabkafkaApi.getToken()) return;
      window.LabkafkaApi.getMyLoans().then(function (res) {
        if (!res || !res.ok || !Array.isArray(res.loans)) return;
        const mapped = res.loans.map(function (l) {
          return {
            loanId: l.loanId,
            bookId: l.bookId,
            borrowedOn: l.borrowedOn,
            dueDate: l.dueDate
          };
        });
        localStorage.setItem(STORAGE_KEYS.myBooks, JSON.stringify(mapped));
      });
    }

    function syncBooksFromBackend() {
      if (!hasLiveBackend()) return;
      window.LabkafkaApi.getBooks().then(function (res) {
        if (!res || !res.ok || !Array.isArray(res.books) || res.books.length === 0) return;
        LibraryStore.books = res.books;
        LibraryStore.save();
        renderAll();
      });
    }

    function completeGoogleSignIn(user) {
      const shouldOpenNotice = pendingCheckoutAfterLogin;
      pendingCheckoutAfterLogin = false;
      saveAuthUser(user);
      renderAuthUI();
      $('#loginModal').removeClass('login-checkout-centered');
      closeModal('loginModal');
      showToast('Signed In with Google', 'Welcome, ' + user.name + ' (' + user.email + ').');
      syncMyBooksFromBackend();
      if (shouldOpenNotice && LibraryStore.cart.length > 0) {
        $('#checkoutFineModal').removeClass('hidden').css('display', 'flex');
      }
    }

    function handleGoogleCredentialResponse(response) {
      const credential = response && response.credential;
      if (!credential) {
        showToast('Google Sign-In Failed', 'Could not read Google account credentials.', 'warn');
        return;
      }

      if (hasLiveBackend()) {
        window.LabkafkaApi.googleSignIn({ credential: credential }).then(function (res) {
          if (res && res.ok && res.user) {
            completeGoogleSignIn(res.user);
            return;
          }
          showToast('Google Sign-In Failed', (res && res.error) || 'Could not verify Google sign-in with server.', 'warn');
        });
        return;
      }

      const payload = parseJwtPayload(credential);
      if (!payload || !payload.email) {
        showToast('Google Sign-In Failed', 'Could not read Google account credentials.', 'warn');
        return;
      }
      completeGoogleSignIn({
        name: payload.name || payload.email.split('@')[0],
        email: payload.email,
        picture: payload.picture || '',
        provider: 'google'
      });
    }

    let googleIdInitialized = false;
    let googleTokenClient = null;

    function ensureGoogleIdInitialized() {
      if (googleIdInitialized) return true;
      if (hasConfiguredGoogleClientId() && window.google && window.google.accounts && window.google.accounts.id) {
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: handleGoogleCredentialResponse
        });
        googleIdInitialized = true;
        return true;
      }
      return false;
    }

    function triggerGoogleSignIn() {
      if (!hasConfiguredGoogleClientId()) return false;
      if (window.google && window.google.accounts && window.google.accounts.oauth2) {
        if (!googleTokenClient) {
          googleTokenClient = window.google.accounts.oauth2.initTokenClient({
            client_id: GOOGLE_CLIENT_ID,
            scope: 'openid email profile',
            callback: function (tokenResp) {
              if (!tokenResp || tokenResp.error || !tokenResp.access_token) {
                if (tokenResp && tokenResp.error && tokenResp.error !== 'access_denied') {
                  showToast('Google Sign-In Error', 'Google sign-in could not be completed.', 'warn');
                }
                return;
              }

              if (hasLiveBackend()) {
                window.LabkafkaApi.googleSignIn({ access_token: tokenResp.access_token }).then(function (res) {
                  if (res && res.ok && res.user) {
                    completeGoogleSignIn(res.user);
                    return;
                  }
                  showToast('Google Sign-In Error', (res && res.error) || 'Unable to verify Google profile on server.', 'warn');
                });
                return;
              }

              fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                headers: { Authorization: 'Bearer ' + tokenResp.access_token }
              })
                .then(function (r) {
                  if (!r.ok) throw new Error('Profile fetch failed');
                  return r.json();
                })
                .then(function (profile) {
                  if (!profile || !profile.email) return;
                  completeGoogleSignIn({
                    name: profile.name || profile.email.split('@')[0],
                    email: profile.email,
                    picture: profile.picture || '',
                    provider: 'google'
                  });
                })
                .catch(function () {
                  showToast('Google Sign-In Error', 'Unable to fetch Google profile.', 'warn');
                });
            },
            error_callback: function (err) {
              if (err && err.type === 'popup_failed_to_open') {
                showToast('Popup Blocked', 'Please allow popups for this site to sign in with Google.', 'warn');
              }
            }
          });
        }
        googleTokenClient.requestAccessToken({ prompt: 'select_account' });
        return true;
      }
      showToast('Google Sign-In Loading', 'Google Sign-In is still initializing. Please click again in a moment.', 'warn');
      return true;
    }

    // Sync live data & session from PHP + MySQL backend when configured
    if (hasLiveBackend()) {
      syncBooksFromBackend();
      if (window.LabkafkaApi.getToken()) {
        window.LabkafkaApi.getMe().then(function (res) {
          if (res && res.ok && res.user) {
            saveAuthUser(res.user);
            renderAuthUI();
            syncMyBooksFromBackend();
          }
        });
      }
    }

    // Initialize Google Identity Services once loaded
    ensureGoogleIdInitialized();
    $(window).on('load', ensureGoogleIdInitialized);

    // Google Log In Popover & Sign Out
    $('#headerLoginBtn').on('click', function (e) {
      e.stopPropagation();
      pendingCheckoutAfterLogin = false;
      const isHidden = $('#loginModal').hasClass('hidden');
      closeHeaderMenus();
      if (isHidden) {
        if (ensureGoogleIdInitialized()) {
          window.google.accounts.id.prompt();
        }
        $('#googleLoginEmail').val('');
        $('#loginModal').removeClass('hidden').css('display', '');
        $(this).attr('aria-expanded', 'true');
      }
    });

    $('#loginModal').on('click', function (e) {
      e.stopPropagation();
    });

    $('#googleLoginForm').on('submit', function (e) {
      e.preventDefault();
      if (triggerGoogleSignIn()) return;

      // Local demo fallback when GOOGLE_CLIENT_ID is not yet configured
      const rawEmail = $.trim($('#googleLoginEmail').val());
      const email = rawEmail || 'patron@gmail.com';
      const localPart = email.split('@')[0].replace(/[._-]+/g, ' ');
      const displayName = localPart.replace(/\b\w/g, function (c) { return c.toUpperCase(); });
      saveAuthUser({ name: displayName, email: email, provider: 'google' });
      renderAuthUI();
      closeModal('loginModal');
      showToast('Signed In (Demo)', 'Welcome, ' + displayName + '. Add your Google OAuth Client ID in app.js for live Google Sign-In.');
    });

    $('#headerSignOutBtn').on('click', function () {
      if (hasLiveBackend()) {
        window.LabkafkaApi.logout();
      }
      saveAuthUser(null);
      if (window.google && window.google.accounts && window.google.accounts.id) {
        window.google.accounts.id.disableAutoSelect();
      }
      renderAuthUI();
      closeHeaderMenus();
      showToast('Signed Out', 'You have been signed out of LABKAFKA.');
    });

    // Catalog Search, Category, Availability, Sort
    $('#catalogSearch').on('input', function () {
      AppState.catalogQuery = $(this).val();
      AppState.catalogPage = 1;
      $('#headerSearchInput').val(AppState.catalogQuery);
      renderCatalogGrid();
    });

    $('#categoryPills').on('click', '.category-box', function () {
      $('#categoryPills .category-box').removeClass('active');
      $(this).addClass('active');
      AppState.catalogCategory = $(this).attr('data-category');
      AppState.catalogPage = 1;
      renderCatalogGrid();
    });

    // Catalog Pagination Controls & Mouse Horizontal Scroll
    enableMouseDragScroll('#categoryPills');
    enableMouseDragScroll('#catalogGrid');

    let scrollSyncTimer = null;
    $('#catalogGrid').on('scroll', function () {
      clearTimeout(scrollSyncTimer);
      scrollSyncTimer = setTimeout(syncCatalogPaginationFromScroll, 60);
    });

    $('#catalogPageButtons').on('click', '.page-num-btn', function () {
      const targetPage = Number($(this).attr('data-page')) || 1;
      if (AppState.catalogShowAll) {
        AppState.catalogShowAll = false;
        AppState.catalogPage = targetPage;
        renderCatalogGrid();
      } else {
        scrollCatalogToPage(targetPage);
      }
    });

    $('#catalogPrevPageBtn').on('click', function () {
      if (AppState.catalogPage > 1) {
        scrollCatalogToPage(AppState.catalogPage - 1);
      }
    });

    $('#catalogNextPageBtn').on('click', function () {
      scrollCatalogToPage(AppState.catalogPage + 1);
    });

    $('#catalogShowAllBtn').on('click', function () {
      AppState.catalogShowAll = !AppState.catalogShowAll;
      AppState.catalogPage = 1;
      renderCatalogGrid();
    });

    $('#availabilityFilter').on('change', function () {
      AppState.catalogAvailability = $(this).val();
      AppState.catalogPage = 1;
      renderCatalogGrid();
    });

    $('#sortCatalog').on('change', function () {
      AppState.catalogSort = $(this).val();
      AppState.catalogPage = 1;
      renderCatalogGrid();
    });

    $('#resetCatalogFiltersBtn').on('click', function () {
      AppState.catalogCategory = 'all';
      AppState.catalogAvailability = 'all';
      AppState.catalogSort = 'callNo';
      AppState.catalogQuery = '';
      AppState.catalogPage = 1;
      AppState.catalogShowAll = false;
      $('#catalogSearch, #headerSearchInput').val('');
      $('#availabilityFilter').val('all');
      $('#sortCatalog').val('callNo');
      $('#categoryPills .category-box').removeClass('active').first().addClass('active');
      renderCatalogGrid();
    });

    // Open Book Details Pop-up when clicking card (excluding action trio buttons)
    $('#catalogGrid')
      .on('click', '.js-read-book', function (e) {
        e.stopPropagation();
        openReaderModal($(this).attr('data-book-id'));
      })
      .on('click', '.js-download-book', function (e) {
        e.stopPropagation();
        downloadBookDossier($(this).attr('data-book-id'));
      })
      .on('click', '.js-load-circulation', function (e) {
        e.stopPropagation();
        jumpToCirculationWithBook($(this).attr('data-book-id'));
      })
      .on('click', '.js-card-borrow', function (e) {
        e.stopPropagation();
        const bookId = $(this).attr('data-book-id');
        if (!LibraryStore.isInCart(bookId)) {
          toggleCartBook(bookId);
        }
        openCartDrawer();
      })
      .on('click', '.js-open-book-details', function () {
        openBookDetailsModal($(this).attr('data-book-id'));
      })
      .on('keydown', '.js-open-book-details', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openBookDetailsModal($(this).attr('data-book-id'));
        }
      });

    // Book Details Modal Actions
    $('#detailsReadBtn').on('click', function () {
      const bookId = $(this).attr('data-book-id');
      closeModal('bookDetailsModal');
      openReaderModal(bookId);
    });

    $('#detailsDownloadBtn').on('click', function () {
      downloadBookDossier($(this).attr('data-book-id'));
    });

    $('#detailsEditBtn').on('click', function () {
      const bookId = $(this).attr('data-book-id');
      closeModal('bookDetailsModal');
      openBookModal(bookId);
    });

    $('#detailsDeleteBtn').on('click', function () {
      const bookId = $(this).attr('data-book-id');
      closeModal('bookDetailsModal');
      openPinDeleteModal('book', bookId);
    });

    $('#detailsBorrowBtn').on('click', function () {
      const bookId = $(this).attr('data-book-id');
      const book = LibraryStore.getBookById(bookId);
      if (!book) return;

      closeModal('bookDetailsModal');
      if (book.availableCopies <= 0) {
        jumpToCirculationWithBook(bookId);
        return;
      }

      if (!LibraryStore.isInCart(bookId)) {
        toggleCartBook(bookId);
      }
      openCartDrawer();
    });

    // Right-Side Cart Drawer Controls
    $('#closeCartDrawerBtn, #cartDrawerBackdrop').on('click', function () {
      closeCartDrawer();
    });

    $('#cartDrawer').on('click', '.js-remove-cart-item', function () {
      toggleCartBook($(this).attr('data-book-id'));
    });

    $('#clearCartBtn').on('click', function () {
      LibraryStore.cart = [];
      LibraryStore.save();
      renderAll();
      showToast('Reading Cart Cleared', 'All queued volumes removed from your cart.', 'warn');
    });

    $('#proceedCartBtn').on('click', function (e) {
      e.stopPropagation();
      if (LibraryStore.cart.length === 0) return;
      const user = loadAuthUser();
      if (!user || !user.email) {
        pendingCheckoutAfterLogin = true;
        closeCartDrawer();
        closeHeaderMenus();
        pendingCheckoutAfterLogin = true;
        if (ensureGoogleIdInitialized()) {
          window.google.accounts.id.prompt();
        }
        $('#loginModal').addClass('login-checkout-centered').removeClass('hidden').css('display', '');
        return;
      }
      $('#checkoutFineModal').removeClass('hidden').css('display', 'flex');
    });

    $('#checkoutFineBackBtn').on('click', function () {
      closeModal('checkoutFineModal');
      openCartDrawer();
    });

    $('#checkoutFineOkBtn').on('click', function () {
      if (LibraryStore.cart.length === 0) {
        closeModal('checkoutFineModal');
        return;
      }

      const cartIds = LibraryStore.cart.slice();

      if (hasLiveBackend()) {
        if (!window.LabkafkaApi.getToken()) {
          closeModal('checkoutFineModal');
          showToast('Sign In Required', 'Please sign in with Google first to borrow books.', 'warn');
          return;
        }

        window.LabkafkaApi.checkoutLoans(cartIds).then(function (res) {
          if (!res || !res.ok) {
            showToast('Checkout Failed', (res && res.error) || 'Could not complete checkout on server.', 'danger');
            return;
          }

          const issued = Array.isArray(res.loans) ? res.loans : [];
          LibraryStore.cart = [];
          LibraryStore.save();
          closeModal('checkoutFineModal');
          closeCartDrawer();
          syncBooksFromBackend();
          syncMyBooksFromBackend();
          renderAll();
          if (issued.length > 0) {
            showToast('Added to My Books', issued.length + ' volume(s) saved to your account (due ' + formatDisplayDate(issued[0].dueDate) + ').');
          } else {
            showToast('Already Borrowed', 'Selected volume(s) are already in your My Books list.', 'warn');
          }
        });
        return;
      }

      let borrowerName = 'Guest Reader';
      let borrowerEmail = 'guest@labkafka.edu.pk';
      try {
        const authRaw = localStorage.getItem(STORAGE_KEYS.auth);
        const user = authRaw ? JSON.parse(authRaw) : null;
        if (user && user.email) {
          borrowerName = user.name || user.email.split('@')[0];
          borrowerEmail = user.email;
        }
      } catch (e) { /* ignore */ }

      const issue = todayISO();
      const due = addDays(issue, 14);
      let issuedCount = 0;

      LibraryStore.cart.forEach(function (bookId) {
        const book = LibraryStore.getBookById(bookId);
        if (!book) return;

        if (book.availableCopies > 0) {
          book.availableCopies = Math.max(0, book.availableCopies - 1);
          LibraryStore.loans.unshift({
            id: 'SLIP-' + Math.floor(1000 + Math.random() * 9000),
            bookId: book.id,
            bookTitle: book.title,
            bookCallNo: book.callNo,
            borrowerName: borrowerName,
            memberId: 'PATRON-01',
            email: borrowerEmail,
            loanType: 'Home Loan',
            issueDate: issue,
            dueDate: due,
            addons: ['14-Day Standard'],
            status: 'Active',
            returnedOn: null
          });
        }

        if (!LibraryStore.hasDuplicateWaitlist(book.id, 'PATRON-01')) {
          LibraryStore.waitlist.unshift({
            id: 'WAIT-' + Math.floor(1000 + Math.random() * 9000),
            bookId: book.id,
            bookTitle: book.title,
            bookCallNo: book.callNo,
            borrowerName: borrowerName,
            memberId: 'PATRON-01',
            email: borrowerEmail,
            requestedOn: issue
          });
        }

        // Save to My Books for the user
        let myBooks = [];
        try {
          const raw = localStorage.getItem(STORAGE_KEYS.myBooks);
          myBooks = raw ? JSON.parse(raw) : [];
        } catch (e) { myBooks = []; }
        if (!myBooks.some(function (m) { return m.bookId === book.id; })) {
          myBooks.unshift({
            bookId: book.id,
            borrowedOn: issue,
            dueDate: due
          });
          localStorage.setItem(STORAGE_KEYS.myBooks, JSON.stringify(myBooks));
        }

        issuedCount += 1;
      });

      LibraryStore.cart = [];
      LibraryStore.save();
      closeModal('checkoutFineModal');
      closeCartDrawer();
      renderAll();
      if (issuedCount > 0) {
        showToast('Added to My Books', issuedCount + ' volume(s) added to My Books (due ' + formatDisplayDate(due) + ').');
      }
    });

    // My Books Pop-up Modal
    function getMyBooks() {
      try {
        const raw = localStorage.getItem(STORAGE_KEYS.myBooks);
        return raw ? JSON.parse(raw) : [];
      } catch (e) {
        return [];
      }
    }

    function renderMyBooksModal() {
      const items = getMyBooks();
      const $list = $('#myBooksList').empty();
      const $empty = $('#myBooksEmptyMsg');

      if (!items.length) {
        $list.addClass('hidden');
        $empty.removeClass('hidden');
        return;
      }

      $empty.addClass('hidden');
      $list.removeClass('hidden');

      items.forEach(function (entry) {
        const book = LibraryStore.getBookById(entry.bookId);
        if (!book) return;
        const coverSrc = book.coverUrl || getBookCoverUrl(book.isbn);
        const $row = $(
          '<div class="my-book-row">' +
            '<img class="my-book-cover" src="' + escapeHTML(coverSrc) + '" alt="' + escapeHTML(book.title) + ' cover">' +
            '<div class="my-book-info">' +
              '<span class="my-book-title">' + escapeHTML(book.title) + '</span>' +
              '<span class="my-book-author">' + escapeHTML(book.author) + ' &middot; ' + escapeHTML(book.callNo) + '</span>' +
              '<span class="my-book-dates">Borrowed: ' + escapeHTML(formatDisplayDate(entry.borrowedOn)) + ' &middot; Due: ' + escapeHTML(formatDisplayDate(entry.dueDate)) + '</span>' +
            '</div>' +
            '<div class="my-book-actions">' +
              '<button type="button" class="btn-outline-dark btn-sm js-mybook-read" data-book-id="' + escapeHTML(book.id) + '">Read</button>' +
              '<button type="button" class="btn-chartreuse-dark btn-sm js-mybook-return" data-book-id="' + escapeHTML(book.id) + '">Return</button>' +
            '</div>' +
          '</div>'
        );
        $row.find('img').on('error', function () { this.src = FALLBACK_COVER_SVG; });
        $list.append($row);
      });
    }

    $('#headerMyBooksLink, #drawerMyBooksBtn').on('click', function (e) {
      e.preventDefault();
      closeHeaderMenus();
      renderMyBooksModal();
      $('#myBooksModal').removeClass('hidden').css('display', 'flex');
    });

    $('#drawerCartBtn').on('click', function () {
      closeHeaderMenus();
      openCartDrawer();
    });

    $('#myBooksList')
      .on('click', '.js-mybook-read', function () {
        const bookId = $(this).attr('data-book-id');
        closeModal('myBooksModal');
        openReaderModal(bookId);
      })
      .on('click', '.js-mybook-return', function () {
        const bookId = $(this).attr('data-book-id');
        const currentItems = getMyBooks();
        const match = currentItems.find(function (m) { return m.bookId === bookId; });

        const applyLocalReturn = function (fineAmount) {
          const updated = getMyBooks().filter(function (m) { return m.bookId !== bookId; });
          localStorage.setItem(STORAGE_KEYS.myBooks, JSON.stringify(updated));
          const book = LibraryStore.getBookById(bookId);
          if (book) {
            book.availableCopies = Math.min(book.totalCopies, book.availableCopies + 1);
            LibraryStore.save();
            renderAll();
          }
          renderMyBooksModal();
          if (fineAmount > 0) {
            showToast('Book Returned (Late Fine: Rs. ' + fineAmount + ')', 'Returned after the 14-day due date. A ' + fineAmount + ' rupee late fine applies.', 'warn');
          } else {
            showToast('Book Returned', 'Removed from My Books.');
          }
        };

        if (hasLiveBackend() && window.LabkafkaApi.getToken()) {
          window.LabkafkaApi.returnLoan({
            loanId: match && match.loanId ? match.loanId : undefined,
            bookId: bookId
          }).then(function (res) {
            if (!res || !res.ok) {
              showToast('Return Failed', (res && res.error) || 'Could not return book on server.', 'danger');
              return;
            }
            applyLocalReturn(Number(res.fineAmount) || 0);
            syncBooksFromBackend();
          });
          return;
        }

        const isLate = Boolean(match && match.dueDate && todayISO() > match.dueDate);
        applyLocalReturn(isLate ? 500 : 0);
      });

    // Open Add Volume Modal
    $('#openAddBookBtn, #headerAddBookBtn, #drawerAddBookBtn').on('click', function () {
      closeHeaderMenus();
      openBookModal(null);
    });

    // Footer Info Pop-up Modals
    $(document).on('click', '[data-info-topic]', function () {
      closeHeaderMenus();
      openInfoModal($(this).attr('data-info-topic'));
    });

    // Modal Forms & Closing
    $('#bookForm').on('submit', handleBookSave);
    $('#pinForm').on('submit', handlePinConfirm);

    $('[data-close-modal]').on('click', function () {
      const targetId = $(this).attr('data-close-modal');
      if (targetId === 'loginModal') {
        pendingCheckoutAfterLogin = false;
      }
      closeModal(targetId);
    });

    $('.modal-backdrop').on('click', function (e) {
      if (e.target === this) {
        closeModal($(this).attr('id'));
      }
    });

    $(document).on('keydown', function (e) {
      if (e.key === 'Escape') {
        closeHeaderMenus();
        $('.modal-backdrop:not(.hidden)').each(function () {
          closeModal($(this).attr('id'));
        });
      }
    });

    // Reset Demo Seed Data
    $('#resetDemoDataBtn').on('click', function () {
      LibraryStore.resetToSeed();
      AppState.selectedBookId = 'BK-101';
      renderAll();
      showToast('Archive Reset', 'Restored default LABKAFKA catalog, loans, waitlist, and cart.');
    });

    // Footer Scroll-Reveal Pop-In Animation
    (function initFooterScrollReveal() {
      const footer = document.querySelector('.site-footer');
      if (!footer) return;

      const popItems = Array.from(
        footer.querySelectorAll(
          '.footer-brand-title, .footer-brand-desc, .footer-social-row, .footer-heading, .footer-links li, .footer-rule, .footer-bottom-bar'
        )
      );
      if (!popItems.length) return;

      popItems.forEach(function (el, idx) {
        el.classList.add('footer-pop-item');
        el.style.transitionDelay = Math.min(idx * 45, 500) + 'ms';
      });
      footer.classList.add('footer-reveal-ready');

      function setPopped(visible) {
        popItems.forEach(function (el) {
          el.classList.toggle('is-popped', visible);
        });
      }

      if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            setPopped(entry.isIntersecting);
          });
        }, { threshold: 0.18 });
        observer.observe(footer);
      } else {
        function checkScroll() {
          const rect = footer.getBoundingClientRect();
          setPopped(rect.top <= window.innerHeight * 0.85 && rect.bottom >= 0);
        }
        window.addEventListener('scroll', checkScroll, { passive: true });
        checkScroll();
      }
    })();

    // Custom Catalog Select Dropdowns (Neon Green Hover)
    (function initCustomSelects() {
      const $selects = $('.select-filters select.select-dark');
      if (!$selects.length) return;

      $selects.each(function () {
        const $native = $(this);
        if ($native.data('customSelectReady')) return;
        $native.data('customSelectReady', true);

        const $wrapper = $('<div class="custom-select"></div>');
        const $trigger = $(
          '<button type="button" class="custom-select-trigger" aria-haspopup="listbox" aria-expanded="false">' +
            '<span class="custom-select-label"></span>' +
            '<svg class="custom-select-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>' +
          '</button>'
        );
        const $menu = $('<ul class="custom-select-menu hidden" role="listbox"></ul>');

        function syncFromNative() {
          const val = $native.val();
          const $selectedOpt = $native.find('option:selected');
          $trigger.find('.custom-select-label').text($selectedOpt.text());
          $menu.find('.custom-select-option').each(function () {
            const isMatch = $(this).attr('data-value') === val;
            $(this).toggleClass('is-selected', isMatch).attr('aria-selected', isMatch ? 'true' : 'false');
          });
        }

        $native.find('option').each(function () {
          const $opt = $(this);
          const $item = $('<li></li>');
          const $btn = $('<button type="button" class="custom-select-option" role="option"></button>')
            .attr('data-value', $opt.val())
            .text($opt.text());

          $btn.on('click', function () {
            $native.val($opt.val()).trigger('change');
            syncFromNative();
            $wrapper.removeClass('is-open');
            $trigger.attr('aria-expanded', 'false');
            $menu.addClass('hidden');
          });

          $item.append($btn);
          $menu.append($item);
        });

        $trigger.on('click', function (e) {
          e.stopPropagation();
          const willOpen = !$wrapper.hasClass('is-open');
          $('.custom-select.is-open').not($wrapper).each(function () {
            $(this).removeClass('is-open');
            $(this).find('.custom-select-trigger').attr('aria-expanded', 'false');
            $(this).find('.custom-select-menu').addClass('hidden');
          });
          $wrapper.toggleClass('is-open', willOpen);
          $trigger.attr('aria-expanded', willOpen ? 'true' : 'false');
          $menu.toggleClass('hidden', !willOpen);
        });

        $native.on('change', syncFromNative);
        syncFromNative();

        $native.addClass('sr-only').attr('tabindex', '-1').after($wrapper);
        $wrapper.append($trigger).append($menu);
      });

      $(document).on('click', function () {
        $('.custom-select.is-open').each(function () {
          $(this).removeClass('is-open');
          $(this).find('.custom-select-trigger').attr('aria-expanded', 'false');
          $(this).find('.custom-select-menu').addClass('hidden');
        });
      });

      $(document).on('keydown', function (e) {
        if (e.key === 'Escape') {
          $('.custom-select.is-open').each(function () {
            $(this).removeClass('is-open');
            $(this).find('.custom-select-trigger').attr('aria-expanded', 'false');
            $(this).find('.custom-select-menu').addClass('hidden');
          });
        }
      });

      // Keep custom label synced when reset buttons programmatically reset .val('all'/'callNo')
      $('#resetCatalogFiltersBtn, #browseAllStacksBtn, #browseTrendingBtn, #headerMyBooksLink').on('click', function () {
        $selects.trigger('change');
      });
    })();
  });
})(jQuery);
