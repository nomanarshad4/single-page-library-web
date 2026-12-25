<div align="center">

# LABKAFKA

**Single-page archival library catalog, Google OAuth patron sign-in, 14-day circulation tracking, and PHP/MySQLi persistence.**

[![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/HTML)
[![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/CSS)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PHP 8](https://img.shields.io/badge/PHP-8.3-777BB4?style=flat-square&logo=php&logoColor=white)](https://www.php.net/)
[![MySQL](https://img.shields.io/badge/MySQL-MySQLi-4479A1?style=flat-square&logo=mysql&logoColor=white)](https://www.mysql.com/)
[![Vercel](https://img.shields.io/badge/Live_Demo-Vercel-000000?style=flat-square&logo=vercel&logoColor=white)](https://labkafka-library.vercel.app/)

[Live Site](https://labkafka-library.vercel.app/) · [Highlights](#core-highlights) · [Features](#walkthrough) · [Architecture](#architecture) · [Tech Stack](#tech-stack) · [Quick Start](#quick-start)

<br />

![LABKAFKA Hero Overview](docs/screenshots/overview.png)

</div>

---

## Core Highlights

- **47-Volume Curated Catalog** — Pre-seeded across 8 academic & literary stacks (*Computer Science*, *Design*, *Philosophy*, *Literature*, *Medicine*, *Personal Growth*, *Science*, and *History*) with Open Library cover art, live KPI metrics, and instant filtering.
- **Google OAuth 2.0 Patron Sign-In** — Integrated with Google Identity Services (`gsi/client`) and verified server-side in PHP (`api/auth.php`), issuing signed HMAC-SHA256 Bearer tokens while persisting patron profiles in MySQL.
- **Accountable Borrowing & Late-Fine Flow** — Anonymous visitors can browse freely and queue up to 4 books in the Borrowing Cart, then sign in with Google between **Checkout** and the **14-Day Loan Notice** (*Rs. 500 fine after 14 days*) so every active loan is tied to a verified account.
- **Transactional PHP 8 + MySQLi Backend** — Prepared statements (`bind_param`), atomic stock updates inside `mysqli` transactions, hashed visitor IP logging (`ip_hash`), and server-side Librarian PIN verification (`password_verify` / salted SHA-256).
- **Desktop & Mobile Optimized** — Full-bleed snap carousels, swipeable pagination, centered modals, and tailored navigation across `1440×900` desktop and `360×800` / `375×812` mobile viewports.

---

## Walkthrough

### Hero & Catalog Explorer
- Monumental `LABKAFKA` editorial header paired with a live KPI bar (**Cataloged Titles**, **Available Copies**, **Active Loans**, **Overdue / Waitlist**).
- Interactive fanned-cover category cards, horizontal shelf scrolling, and paginated browsing.

![Catalog & Indexed Stacks](docs/screenshots/catalog.png)

### Book Details, Reader & Offline Dossier
- Clicking any volume opens **Book Details** with full bibliographic metadata (`ISBN-13`, `Shelf Bay`, `Copies`), **Read** (in-page synopsis & reading guide modal), **Borrow**, and **Download** (offline `.txt` study dossier).
- Every `read` and `download` event is logged to `activity_logs` when connected to the backend.

![Book Details Modal](docs/screenshots/details.png)

### Borrowing Cart, Login Gate & My Books
- **Slide-Over Cart Drawer** manages up to 4 queued volumes.
- **Checkout Flow**: `Borrow` → `CHECKOUT & ISSUE LOANS` → **Google Sign-In** (if signed out) → **Loan Notice** (`Back` / `OK`) → **My Books** with due-date tracking and late-return fine detection (`Rs. 500` after 14 days).

![Checkout Google Sign-In Gate](docs/screenshots/login.png)

### Mobile-Optimized Experience
- Full-bleed swipeable category & book shelf carousels, streamlined mobile header/footer, and centered modals across `360×800` and `375×812` viewports.

![Mobile View](docs/screenshots/mobile.png)

### Catalog Management & PIN Safeguard
- **Add / Edit Volume** modal with client- and server-side validation for ISBN-13, Call Number, copies, and shelf location.
- **PIN-Protected Delete** verifies the Librarian PIN against `LIBRARIAN_PIN_HASH` in `.env` and blocks deletion if active loans exist.

---

## Architecture

| Layer / Area | Files | Responsibility |
| --- | --- | --- |
| Frontend UI & Interactions | `index.html`, `css/style.css`, `js/app.js` | Single-page layout, responsive mobile/desktop styles, modals, cart drawer, and Google Sign-In UI |
| Typed API Bridge | `src/api.ts` → `js/api-client.js` | TypeScript interfaces and `window.LabkafkaApi` `fetch` wrapper with Bearer token handling |
| PHP Core & Security | `api/config.php`, `api/bootstrap.php`, `api/health.php`, `.htaccess` | `.env` loader, CORS/security headers, TLS `mysqli` connector, HMAC auth, and auto-seeding |
| Auth, Books, Loans & Logs | `api/auth.php`, `api/books.php`, `api/loans.php`, `api/activity.php` | Google token verification, catalog CRUD, transactional checkouts/returns, and activity logs |
| Database Schema & Seed | `database/schema.sql`, `database/seed_books.json` | `users`, `books`, `loans`, and `activity_logs` tables plus all 47 starter books |
| Deployment & Secrets | `Dockerfile`, `render.yaml`, `.env.example`, `.gitignore`, `.vercelignore` | Render Docker PHP 8.3 container, Vercel static exclusions, and secret protection |

---

## Tech Stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| Frontend | HTML5, CSS3, JavaScript (ES6), jQuery 3.5.1 | Editorial UI, responsive breakpoints, and DOM/cart state |
| API Client | TypeScript 5.7 | Strictly typed REST client compiled to `js/api-client.js` |
| Backend | PHP 8.3 (`mysqli`), Apache | Prepared-statement REST endpoints, transactions, and OAuth verification |
| Database | MySQL 8+ (TiDB Cloud / Aiven / Local) | Relational persistence for `users`, `books`, `loans`, and `activity_logs` |
| Auth & Hosting | Google Identity Services, Vercel, Render (Docker) | Live frontend hosting, OAuth 2.0 Sign-In, and containerized PHP API |

---

## Quick Start

### 1. Frontend & TypeScript Build
```bash
npm install
npm run typecheck
npm run build
```

### 2. Environment Setup (`.env`)
Copy `.env.example` to `.env` (never commit `.env` to GitHub) and fill in your database and security values:
```bash
cp .env.example .env
```
- `APP_SECRET`: 64-character random hex secret for HMAC Bearer tokens and IP hashing.
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`, `DB_SSL`: MySQL connection settings.
- `GOOGLE_CLIENT_ID`: Google OAuth 2.0 Web Client ID.
- `LIBRARIAN_PIN_HASH`: Bcrypt or `sha256:<salt>:<hash>` for delete authorization.

### 3. Database Setup
Import `database/schema.sql` into MySQL (or let `api/bootstrap.php` auto-create tables and seed all 47 books on the first request).
