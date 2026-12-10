# SkillProof

**An evidence-based portfolio, job-matching and scholarship-eligibility platform.**

SkillProof replaces self-reported skill lists with verifiable evidence. Students and job seekers build a structured profile, attach proof to every skill, publish a portfolio, and receive explainable job and scholarship assessments generated from real profile data.

No score in this application is hardcoded. Every number returned to the UI is computed by a documented algorithm from database rows, and every assessment includes the reasoning behind it.

---

## Contents

- [Feature overview](#feature-overview)
- [Technology](#technology)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Demo accounts and demo data](#demo-accounts-and-demo-data)
- [Scripts](#scripts)
- [How the scoring works](#how-the-scoring-works)
- [API reference](#api-reference)
- [Security model](#security-model)
- [Uploads and PDF export](#uploads-and-pdf-export)
- [Testing](#testing)
- [Design system](#design-system)
- [Known limitations](#known-limitations)

---

## Feature overview

**Accounts and onboarding**
- Registration, login, logout, password change, forgot/reset password
- 10-step onboarding with saved progress and resumable drafts
- Profile photo, professional headline, career summary, location, work preferences, financial-need status
- Career goals with priority ordering

**Evidence library**
- Education, skills, projects, certificates, work experience, achievements and professional links
- Evidence items mapped to skills, with file attachments (PDF/image) and external links
- Evidence strength graded by type diversity, not by self-declared proficiency
- Library sync: automatically detects skills mentioned in projects, certificates, experience and achievements

**Portfolio**
- Six templates: modern, minimal, creative, technical, academic, corporate
- Accent colour, tagline, about section, section ordering and visibility
- Public URL with publish/unpublish; private preview for the owner
- Email and phone shown publicly only when explicitly enabled
- Print-ready PDF generated server-side with PDFKit

**Analysis**
- Portfolio completeness across nine weighted sections
- Evidence coverage per skill
- Goal compatibility against a target career role
- Skill-gap report with prioritised recommendations and a learning roadmap
- Saved opportunities and an application tracker

**Opportunities**
- Job matching with weighted scoring plus separate mandatory-skill and education checks
- Scholarship eligibility screening with hard criteria, soft criteria and explicit `unknown` outcomes
- Demo records are labelled; verification requires a real source URL and deadline

**Administration**
- Platform statistics, user activation/deactivation, audit log
- Job and scholarship CRUD, including per-job skill requirements
- Verification queue; verifying clears demo status and records the verification time

**Experience**
- Cinematic Three.js homepage with GSAP reveals, cursor spotlight and reduced-motion/low-power fallbacks
- Responsive dark interface with a consistent design system
- Semantic markup, keyboard focus states and ARIA labels on interactive controls

---

## Technology

| Layer | Choice |
| --- | --- |
| Frontend | HTML5, CSS3, vanilla ES modules |
| 3D / motion | Three.js 0.169, GSAP 3.12 |
| Charts | Chart.js 4.4 |
| Backend | Node.js 18+, Express 4 |
| Database | MySQL 8 (MariaDB 10.6+ compatible), `mysql2` |
| Sessions | `express-session` + MySQL session store |
| Passwords | bcryptjs, cost 12 |
| Validation | Hand-written schema validator (no ORM) |
| Files | Multer, memory storage validated then written outside the web root |
| PDF | PDFKit |

Vendor JavaScript is served from `node_modules` (`/vendor/three`, `/vendor/gsap`, `/vendor/chartjs`), so the application has no runtime CDN dependency for scripts. Fonts load from Google Fonts with a system-font fallback.

---

## Project structure

```
.
├── backend/
│   ├── algorithms/        portfolio.js, skillGap.js, jobMatch.js, scholarship.js, skills.js
│   ├── config/            env.js, db.js
│   ├── middleware/        auth.js, csrf.js, errors.js, security.js
│   ├── routes/            auth, profile, resources, evidence, portfolio, analysis, roadmap,
│   │                      jobs, scholarships, saved, applications, dashboard, notifications,
│   │                      admin, public
│   ├── services/          profileData, matching, gapService, portfolioView, pdf, library
│   ├── tests/             algorithms.test.js, api.test.js
│   ├── utils/             validate, http, files, collection
│   ├── app.js
│   └── server.js
├── database/
│   ├── schema.sql         full relational schema
│   ├── migrate.js         migration runner
│   ├── seed.js            demo dataset
│   ├── create-admin.js
│   └── seeders/
├── frontend/
│   ├── index.html         homepage
│   ├── auth.html          login / register / reset
│   ├── onboarding.html
│   ├── dashboard.html
│   ├── portfolio.html     public portfolio
│   ├── admin.html
│   ├── 404.html
│   └── assets/
│       ├── css/           base.css, home.css, app.css, portfolio.css
│       ├── js/            api, ui, schemas, home, auth, onboarding, dashboard, portfolio-public, admin
│       ├── images/
│       └── videos/
├── .env.example
├── package.json
└── README.md
```

Uploads and generated files live in `backend/uploads/` and `backend/reports/` (gitignored, outside the web root).

---

## Getting started

### Prerequisites

- Node.js **18.18+** (developed on Node 20)
- MySQL **8** or MariaDB **10.6+**
- No build step is required

### 1. Create the database and user

```sql
CREATE DATABASE skillproof CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'skillproof'@'localhost' IDENTIFIED BY 'choose-a-strong-password';
GRANT ALL PRIVILEGES ON skillproof.* TO 'skillproof'@'localhost';
FLUSH PRIVILEGES;
```

### 2. Configure the environment

```bash
cp .env.example .env
```

Edit `.env`:

```ini
NODE_ENV=development
PORT=3000
SITE_URL=http://localhost:3000

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=skillproof
DB_PASSWORD=choose-a-strong-password
DB_NAME=skillproof

SESSION_SECRET=<64+ random characters>
MAX_UPLOAD_MB=5
DEMO_DATA=true
```

Generate a session secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 3. Install and initialise

```bash
npm install
npm run db:migrate     # creates all tables
npm run db:seed        # optional: demo users and demo opportunities
npm start
```

Open <http://localhost:3000>.

### 4. Create an administrator

No administrator password is committed. Create one explicitly:

```bash
npm run admin:create -- --email admin@example.com --password "StrongPass123" --name "Site Admin"
```

Values can also come from `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `ADMIN_NAME` in `.env`. If the email already exists, the account is promoted to `admin`.

### Resetting the database

```bash
npm run db:reset       # drops, migrates and re-seeds
```

`db:migrate -- --reset` drops existing tables first. **This destroys all data.**

---

## Demo accounts and demo data

When `DEMO_DATA=true` and the seed has been run:

| Account | Password | Purpose |
| --- | --- | --- |
| `student@skillproof.demo` | `Demo@12345` | Student with a populated, published portfolio |
| `admin@skillproof.local` | `Admin@12345` | Administrator (seed only; change or remove for any real deployment) |

Demo opportunities carry `is_demo = 1` and `verification_status = 'demo'`. The UI shows an explicit **Demo data** badge wherever they appear, and the badge is never hidden by the matching engines. Employers, providers and awards in the seed are fictional; application URLs are `NULL`. Demo records cannot leave demo status through the normal edit form alone — an administrator must add a real source URL and deadline and use the verification queue, which records who verified it and when.

Run `npm run db:seed` only for demonstration or evaluation. For a clean installation, skip it and create your own administrator.

---

## Scripts

| Command | Description |
| --- | --- |
| `npm start` | Start the production-mode server (reads `.env`) |
| `npm run dev` | Start with `node --watch` |
| `npm run db:migrate` | Apply `database/schema.sql` |
| `npm run db:seed` | Insert demo data (idempotent where possible) |
| `npm run db:reset` | Drop → migrate → seed |
| `npm run admin:create -- --email … --password …` | Create or promote an administrator |
| `npm test` | Algorithm unit tests + live API integration tests |

---

## How the scoring works

### Portfolio completeness (0–100)

| Section | Max points |
| --- | --- |
| Personal profile | 15 |
| Education | 10 |
| Skills | 15 |
| Evidence coverage | 20 |
| Projects | 15 |
| Certificates | 8 |
| Work experience | 7 |
| Achievements | 5 |
| Professional links | 5 |

Each section returns earned points, missing information and tips. Partial credit is explicit (for example, one education record earns 6/10, a GPA adds 2, a field of study adds 1, and a description or transcript adds 1).

### Overall portfolio score

```
overall = completeness × 0.35
        + evidence      × 0.25
        + skillStrength × 0.15
        + goalMatch     × 0.25
```

Skill strength combines proficiency with evidence level, so a claimed "expert" skill with no proof scores lower than an "advanced" skill supported by a project and work experience.

### Job matching

| Component | Weight |
| --- | --- |
| Required skills | 40 |
| Preferred skills | 15 |
| Education | 15 |
| Experience | 10 |
| Goal relevance | 10 |
| Work/location preferences | 10 |

The percentage is a fit score, not an eligibility verdict. Independently of the score:

- A missing **mandatory** skill → `not_eligible`, even if the percentage is high.
- Education more than one level below the requirement → `not_eligible`.
- Missing required skills, below-level skills, unverifiable education or insufficient experience → `partial`.
- Closed/expired listings are excluded from recommendations and labelled in the detail view.

Every result includes a component breakdown, matched and missing skills, education/experience notes, a written explanation and a suggested next step.

### Scholarship eligibility

Hard criteria (nationality, degree level, field, GPA, age, financial need) produce `met`, `failed` or `unknown`. The engine never returns eligible when a mandatory criterion is unmet or unverifiable. Statuses:

| Status | Meaning |
| --- | --- |
| `eligible` | All verifiable hard criteria met; required documents present |
| `likely_eligible` | Hard criteria met; documents still outstanding |
| `more_info_required` | A hard criterion cannot be evaluated from the profile |
| `not_eligible` | At least one hard criterion failed |
| `deadline_passed` | The published deadline has passed |
| `upcoming` | Applications have not opened yet |

The UI labels the result as profile-based screening, **not** an award decision by the provider.

---

## API reference

All API responses use one envelope:

```json
{ "success": true, "data": { } }
```

Errors use:

```json
{ "success": false, "error": { "message": "…", "fields": { "field": "…" } } }
```

Authentication is a MySQL-backed session cookie (`skillproof.sid`, HttpOnly, SameSite=Lax). State-changing requests require the CSRF token from `GET /api/csrf` in the `x-csrf-token` header and a same-origin `Origin`/`Referer`.

### Authentication — `/api/auth`
| Method | Path | Notes |
| --- | --- | --- |
| POST | `/register` | Public |
| POST | `/login` | Rate-limited |
| POST | `/logout` | |
| GET | `/me` | Session user |
| POST | `/forgot-password` | Always the same response |
| POST | `/reset-password` | Token + new password |
| PUT | `/password` | Current + new password |

### Profile and goals — `/api/profile`
`GET /`, `PUT /`, `GET /completion`, `POST /photo`, `DELETE /photo`, `PUT /onboarding`, `GET /career-roles`, `GET|POST /goals`, `PUT|DELETE /goals/:id`

### Library — `/api/education`, `/api/skills`, `/api/projects`, `/api/certificates`, `/api/experience`, `/api/achievements`, `/api/professional-links`
Each exposes owner-scoped CRUD (`GET /`, `POST /`, `PUT /:id`, `DELETE /:id`). Education, certificate and project attachments use `PUT /:id/document|file|image` (multipart).

### Evidence — `/api/evidence`
`GET /`, `POST /`, `POST /:id/map-skill`, `DELETE /:id/map-skill/:skillId`, `POST /:id/file` (multipart), `DELETE /:id`, `POST /sync-library`

### Analysis and roadmap
| Method | Path | Notes |
| --- | --- | --- |
| POST | `/api/analysis/portfolio` | Run and store analysis |
| GET | `/api/analysis/portfolio/latest` | Latest stored analysis |
| POST | `/api/analysis/skill-gaps` | Run gap analysis |
| GET | `/api/analysis/skill-gaps` | Latest gap report |
| GET | `/api/learning-roadmap` | Tasks with progress |
| POST | `/api/learning-roadmap/generate` | Generate from latest gaps |
| POST | `/api/learning-roadmap/tasks` | Add task |
| PUT/DELETE | `/api/learning-roadmap/tasks/:id` | |

### Portfolio — `/api/portfolio`
`GET /`, `POST /`, `PUT /:id`, `PUT /:id/sections` (order + visibility), `POST /:id/publish`, `POST /:id/unpublish`, `GET /:id/preview`, `GET /:id/pdf`

### Opportunities
| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/jobs` | List with filters + pagination |
| GET | `/api/jobs/recommendations` | Ranked; each item has a `match` object |
| GET | `/api/jobs/:id` | Detail + requirements + saved/application state |
| GET | `/api/jobs/:id/match-analysis` | Score breakdown only |
| GET | `/api/scholarships` | List with filters |
| GET | `/api/scholarships/recommendations` | Eligibility-screened |
| GET | `/api/scholarships/:id` | Detail with `match` |
| GET | `/api/scholarships/:id/eligibility` | Criteria checks only |
| GET/POST/DELETE | `/api/saved-opportunities` (+ `DELETE /by-opportunity/:type/:id`) | Saved items |
| GET/POST/PUT/DELETE | `/api/applications` | Application tracker |

### Dashboard and notifications
`GET /api/dashboard/overview`, `/portfolio-summary`, `/opportunity-summary`, `/application-summary`
`GET /api/notifications`, `PUT /api/notifications/:id/read`, `PUT /api/notifications/read-all`

### Administration — `/api/admin` (admin role required)
`GET /dashboard`, `GET /users`, `PUT /users/:id/status`
`GET|POST /jobs`, `PUT|DELETE /jobs/:id`
`GET|POST /scholarships`, `PUT|DELETE /scholarships/:id`
`GET /opportunities/pending-verification`, `POST /opportunities/:id/verify`
`GET /audit-log`

### Public
| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/public/portfolio/:slug` | Published and public only; no internal IDs |
| GET | `/api/uploads/:userId/:filename` | Owner only, except a published portfolio's profile photo |

### Pages
`/`, `/auth`, `/onboarding`, `/dashboard`, `/admin`, `/portfolio/:slug`, and a branded HTML 404 for unknown pages.

---

## Security model

- Passwords hashed with bcrypt cost 12; login failures do not disclose whether an email exists.
- Sessions stored in MySQL; cookies are `HttpOnly`, `SameSite=Lax`, and `Secure` in production.
- CSRF: session-bound token header plus same-origin check on every mutating request.
- Authorization: every library, evidence, portfolio, saved, application and roadmap query is scoped by the session user. Admin routes require `role = 'admin'`.
- Uploaded files are validated by MIME type and size, stored outside `frontend/`, and served only through an authenticated route. Documents and PDFs are never public; only a profile photo of a published public portfolio is readable without a session.
- Helmet sets a restrictive CSP (self-hosted scripts/styles, Google Fonts allowed); no inline scripts are used.
- Rate limits: 600 API requests/15 min, 30 auth attempts/15 min, 120 writes/min per IP.
- SQL is always parameterised. `mysql2` `dateStrings` and `decimalNumbers` avoid timezone/float surprises.
- Admin account creation is a CLI action; no default password exists in source.
- Audit log records administrative changes (job/scholarship create, update, delete, verify, user status).

**Production checklist:** set `NODE_ENV=production`, a strong `SESSION_SECRET`, HTTPS behind a trusted proxy, a non-root database user, and disable or replace demo credentials. The in-memory rate limiter is per process; use a shared store (Redis) when running multiple instances.

---

## Uploads and PDF export

- Allowed images: JPEG, PNG, WebP. Allowed documents: PDF. Default limit 5 MB (`MAX_UPLOAD_MB`).
- Filenames are generated (`timestamp-random.ext`); user-supplied names are never used.
- Portfolio PDFs are generated on demand for the authenticated owner and streamed as `application/pdf`.
- `UPLOAD_DIR` and `REPORT_DIR` can be moved, but must remain outside the served `frontend/` directory.

---

## Testing

```bash
npm test
```

- `backend/tests/algorithms.test.js` — unit tests for skill aliases, evidence strength, completeness, goal analysis, skill gaps, job matching (including mandatory-skill rejection), GPA normalisation and scholarship eligibility outcomes.
- `backend/tests/api.test.js` — starts the real Express app on an ephemeral port and tests health, anonymous rejection, CSRF enforcement, demo login, student → admin authorization denial, recommendation payloads, public portfolio access and private-slug 404s.

The integration tests require a migrated and seeded database configured in `.env`. They do not modify application data beyond session rows and stored match results for the demo user.

There are no browser end-to-end tests; UI verification is manual.

---

## Design system

| Token | Value |
| --- | --- |
| Background | `#080D18` |
| Surface | `#101827` |
| Raised surface | `#151F30` |
| Primary accent | `#3B82F6` |
| Secondary accent | `#14B8A6` |
| Tertiary accent | `#8B5CF6` |
| Body font | Inter |
| Display font | Plus Jakarta Sans |
| Alternate display | Manrope |

Reusable primitives live in `frontend/assets/css/base.css` (tokens, buttons, forms, badges, tables) and `app.css` (dashboard shell, panels, charts). The public portfolio uses `portfolio.css`, with per-template modifiers.

Reduced motion is respected through `prefers-reduced-motion`. The homepage disables 3D and heavy animation on small screens, low device memory, or when WebGL is unavailable, and falls back to a poster image if the background video cannot play.

---

## Known limitations

- **No email provider is configured.** Password-reset tokens are stored hashed with a 30-minute expiry; in development the reset URL is returned in the API response so the flow can be tested. In production the link is never returned — connect an email service before relying on self-service resets.
- **Demo data is fictional.** Jobs, scholarships, employers and providers in the seed are not real. The badge and verification workflow exist so demo records can never be mistaken for verified opportunities; do not present them as real.
- **Verification is administrative, not automatic.** SkillProof does not contact employers or institutions. "Verified" means an administrator confirmed the record against the source URL.
- **Verified opportunities require a deadline and source URL.** This is enforced by the API; a record without them cannot be verified.
- **Local file storage.** Uploads are written to local disk, so a multi-instance or ephemeral deployment needs shared object storage. PDFs are generated on demand and not persisted.
- **In-memory rate limiting.** Limits reset on restart and are not shared across instances.
- **MySQL target.** The schema targets MySQL 8; the application was verified end-to-end against MariaDB 10.11.6. Other engines (PostgreSQL, SQLite) are not supported.
- **Media licensing.** Background video and photographs are sourced from Pexels under its free licence; replace them with your own assets for a commercial deployment. Google Fonts are loaded from Google's CDN.
- **No native mobile app or real-time features.** The interface is responsive, but there is no push notification, chat or live-update channel.
