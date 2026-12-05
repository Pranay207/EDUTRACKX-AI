<p align="center">
  <img src="public/pwa-icon-192.svg" alt="EduTrackX AI logo" width="88" height="88">
</p>

<h1 align="center">EduTrackX AI</h1>

<p align="center">
  <strong>One workspace for learning, teaching, and school operations.</strong><br>
  Academic management and AI study support for students, teachers, parents, and administrators.
</p>

<p align="center">
  <a href="#tech-stack"><img src="https://img.shields.io/badge/React-18-149ECA?style=flat-square&amp;logo=react&amp;logoColor=white" alt="React 18"></a>
  <a href="#tech-stack"><img src="https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&amp;logo=vite&amp;logoColor=white" alt="Vite 6"></a>
  <a href="#architecture"><img src="https://img.shields.io/badge/Supabase-Auth%20%26%20Data-3ECF8E?style=flat-square&amp;logo=supabase&amp;logoColor=white" alt="Supabase authentication and data"></a>
  <a href="#ai-and-automation"><img src="https://img.shields.io/badge/Gemini-AI%20Assistance-4285F4?style=flat-square" alt="Gemini AI assistance"></a>
  <a href="#pwa-and-offline-behavior"><img src="https://img.shields.io/badge/PWA-Installable-5A0FC8?style=flat-square" alt="Installable progressive web app"></a>
</p>

<p align="center">
  <a href="#four-connected-portals">Portals</a> ·
  <a href="#features">Features</a> ·
  <a href="#getting-started">Quick Start</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#integrations">Integrations</a> ·
  <a href="#verification">Verification</a>
</p>

EduTrackX AI connects academic records with the daily work around them:
attendance, assessments, assignments, study planning, communication, live classes,
documents, and fees. Each role gets a dedicated entry point and access to the
workflows relevant to that role.

The repository includes a React application, Supabase authentication and data
access, a local Express API, and Vercel serverless functions. Gemini adds study
assistance, material generation, file extraction, and grading suggestions.
External services require their own configuration; the public landing page
does not require sign-in, while academic portals use Supabase accounts.

## Four connected portals

| Portal | What users can do | Entry route |
| --- | --- | --- |
| **Student** | Track subjects, marks, attendance, deadlines, study sessions, materials, achievements, fees, and documents | `/studentlogin` |
| **Teacher** | Manage assigned subjects, student records, marks, attendance, assignments, live sessions, and parent communication | `/teacherlogin` |
| **Parent** | Follow a linked child's grades, attendance, alerts, upcoming work, fees, and class activity | `/parentlogin` |
| **Administrator** | Access shared academic views and operational workflows, including documents, fees, communication, and provider setup | `/adminlogin` |

Role navigation is defined in [roleAccess.js](src/lib/roleAccess.js). Teacher
assignment and parent-child relationships depend on the institution's account
metadata and enrollment records.

## Features

| Area | Included workflows |
| --- | --- |
| **Academic records** | Subjects, terms, enrollments, marks, weighted performance summaries, gradebook, timetable, and progress reports |
| **Attendance** | Teacher entry, student and parent views, session check-ins with rotating codes, optional location checks, and external device-event capture |
| **Assignments** | Deadlines, text/file submissions, submission history, teacher review, feedback, and awarded scores |
| **Study tools** | Study-session tracking, Pomodoro timer, study planning, voice journal, flashcards, quizzes, and study guides |
| **Academic insights** | Performance trends, topic mastery, rule-based risk indicators, intervention suggestions, and parent summaries |
| **Communication** | Messages, notifications, parent alerts, broadcast composition, and provider delivery logs |
| **Live classes** | Scheduling, external meeting links, join windows, attendance tracking, reminders, and recording links |
| **Institution operations** | Document request/issuance workflows, downloadable reports, fee schedules, invoices, and optional Razorpay checkout |
| **Mobile access** | Responsive layouts, an installable PWA, cached resources, and queued data changes during connectivity loss |

### AI and automation

Gemini-backed features are accessed through the server API:

- A study assistant with academic context.
- Study recommendations, intervention suggestions, and generated reports.
- Study guides, flashcards, and quizzes.
- Grading suggestions, grammar feedback, and question explanations.
- Marks and text extraction from uploaded images or PDFs.

Academic calculations and risk indicators also use deterministic logic in
[academicIntelligence.js](src/lib/academicIntelligence.js),
[teacherIntelligence.js](src/lib/teacherIntelligence.js), and
[parentIntelligence.js](src/lib/parentIntelligence.js). These are distinct from
model-generated recommendations. AI scores, predictions, and extracted values
need review; no independently measured model accuracy is claimed.

The API supports configurable Gemini retries and fallback model names.
Live-class reminders and attendance finalization have a separate automation
endpoint that must be invoked by an external scheduler.

## Architecture

```mermaid
flowchart TD
    People["Student · Teacher · Parent · Admin"] --> Web["React + Vite application"]
    Web -->|"Authentication, records, files"| Supabase["Supabase Auth, PostgreSQL and Storage"]
    Web -->|"/api/*"| API["Express locally / Vercel functions when deployed"]
    API --> Gemini["Google Gemini"]
    API --> Providers["Messaging, Razorpay and ERP/SIS providers"]
    API -->|"Attendance and class automation"| Supabase
    Web <--> Local["Browser cache and queued changes"]
```

The browser accesses Supabase through the shared
[data adapter](src/api/supabaseClient.js). AI, payment, communication, and device
operations use same-origin API routes. During development,
[vite.config.js](vite.config.js) proxies those routes to the local Express
server on port `8787`. Deployment uses the functions under `api/` and the
rewrites in [vercel.json](vercel.json).

### Tech stack

| Layer | Technologies |
| --- | --- |
| Interface | React 18, Vite 6, React Router 7 |
| UI and interaction | Tailwind CSS, Radix UI, Lucide, Framer Motion |
| Server state and forms | TanStack Query, React Hook Form, Zod |
| Authentication and persistence | Supabase Auth, PostgreSQL, Supabase Storage |
| Backend | Node.js, Express 5, Vercel serverless functions |
| AI | Google Gemini through `@google/generative-ai` |
| Charts and reports | Recharts, jsPDF, html2canvas |
| PWA | Web app manifest, service worker, browser storage, reconnect synchronization |

## Getting started

### 1. Install the project

Use **Node.js 24** and npm. The local checks below were run with **Node.js 24.11.0**
and **npm 11.6.1**.

```sh
git clone https://github.com/Pranay207/EDUTRACKX-AI.git
cd EDUTRACKX-AI
npm ci
```

### 2. Connect Supabase

For your own installation, set your project's URL and **public anon key** in
[src/lib/supabase.js](src/lib/supabase.js). The current browser client reads
these values from that file; it does not read `VITE_SUPABASE_URL` or
`VITE_SUPABASE_ANON_KEY`.

Configure Supabase email/password authentication and the academic entity
tables used by the application. Core entities include `Subject`, `Enrollment`,
`Mark`, and `AttendanceRecord`; their usage is visible in
[portalData.js](src/lib/portalData.js) and the individual pages.

The repository includes the following supplemental SQL scripts:

| Script | Purpose |
| --- | --- |
| [assignment_submission_schema.sql](assignment_submission_schema.sql) | Assignment submission fields and policies |
| [attendance_session_schema.sql](attendance_session_schema.sql) | Attendance sessions, check-ins, indexes, and policies |
| [attendance_security.sql](attendance_security.sql) | Attendance-record policies that reference subjects and enrollments |

These scripts are **not a complete database bootstrap**. Start with the core
institution schema, apply the relevant additions, and review database policies
for your deployment. Client-side role navigation does not replace database
authorization. File uploads use the `edutrackx-assets` bucket by default; configure
its storage policies for the intended upload and sharing workflow.

### 3. Configure the local API

Create or update a local `.env` file at the repository root:

```dotenv
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
AI_SERVER_PORT=8787
FRONTEND_URL=http://localhost:5173
VITE_ENABLE_GOOGLE_AUTH=false
```

`GEMINI_API_KEY` is needed for AI features. The API can start without it, but AI
requests will fail until it is configured. The model name above is the current
code default; select a model available to your account.

Server-side attendance and live-class automation additionally use:

```dotenv
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_server_only_service_role_key
CRON_SECRET=replace_with_a_long_random_secret
```

Keep service-role credentials, AI keys, payment secrets, and messaging tokens
on the server. Values prefixed with `VITE_` are exposed to the browser.
`.env` files are Git-ignored.

Google sign-in is optional. Enable the Google provider and the appropriate
redirect URLs in Supabase, then set `VITE_ENABLE_GOOGLE_AUTH=true` and restart
the frontend.

### 4. Start development

```sh
npm run dev
```

This starts both services:

| Service | Default address |
| --- | --- |
| React application | http://localhost:5173 |
| Local API | http://localhost:8787 |
| API health endpoint | http://localhost:8787/api/ai/health |

Use the frontend address to open the application. Choose a portal and sign in
with a configured account. Teachers need assigned subjects, and parents need
linked student records, for those portals to show the intended data.

Keep `AI_SERVER_PORT=8787` unless you also update the proxy targets in
`vite.config.js`.

## Integrations

Provider adapters are included in the source. Configuration status reports
whether required values are present; it does not prove successful delivery,
payment settlement, or device compatibility.

| Integration | Purpose | Main server configuration |
| --- | --- | --- |
| **Gemini** | AI text, structured responses, grading assistance, and file extraction | `GEMINI_API_KEY`, `GEMINI_MODEL` |
| **WhatsApp Cloud API** | Parent messages, broadcasts, and reminders | `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` |
| **Resend** | Email delivery | `RESEND_API_KEY`, `EMAIL_FROM` |
| **Twilio** | SMS delivery | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` |
| **Razorpay** | Fee checkout, order creation, and signature verification | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` |
| **ERP/SIS REST API** | Retrieve student/subject data and stage synchronization work | `ERP_SIS_BASE_URL`, optional `ERP_SIS_API_KEY` and endpoint paths |
| **Attendance devices** | Receive external QR/biometric device events and persist attendance | `BIOMETRIC_DEVICE_SHARED_SECRET`, server Supabase credentials |

Follow [INTEGRATIONS_SETUP.md](INTEGRATIONS_SETUP.md) for communication, ERP/SIS,
device payloads, and scheduler setup. See
[RAZORPAY_INTEGRATION.md](RAZORPAY_INTEGRATION.md) for payment configuration.

The attendance endpoint receives events from an external device; it does not
perform biometric recognition. Razorpay webhooks verify and acknowledge events,
but durable webhook persistence and invoice reconciliation remain integration
work. AI and provider workflows were not exercised by the static checks below.

### API entry points

| Route | Purpose |
| --- | --- |
| `GET /api/ai/health` | API liveness; does not validate the Gemini key |
| `POST /api/ai/text`, `POST /api/ai/structured`, `POST /api/ai/extract-file` | AI text, JSON output, and multipart file extraction |
| `GET /api/integrations/status` | Provider configuration status |
| `POST /api/integrations/deliver`, `POST /api/integrations/erp-sync`, `POST /api/integrations/attendance-capture` | Communication, ERP/SIS, and device operations |
| `GET /api/payments/razorpay/config`; `POST /api/payments/razorpay/order`, `POST /api/payments/razorpay/verify`, `POST /api/payments/razorpay/webhook` | Payment configuration, checkout, and verification |
| `GET /api/live-classes/automation` | Class reminders, state updates, and attendance finalization |

For scheduled automation, set `CRON_SECRET` and send
`Authorization: Bearer <CRON_SECRET>`. No recurring scheduler is declared in
`vercel.json`; configure one separately.

## PWA and offline behavior

The production build registers [public/sw.js](public/sw.js) and provides an
install prompt when the browser supports it. The service worker caches the
application shell and assets; previously loaded entity data and queued mutations
are managed separately through browser storage.

Pending changes can synchronize when connectivity returns or through **Sync
Now**. AI calls, payment requests, external message delivery, and initial
authentication still need connectivity. This is not a fully offline backend.

Development mode clears the application's existing PWA caches and registrations
to avoid serving stale assets. Use a production build to inspect installation
and offline behavior.

## Development commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run the frontend and local API together |
| `npm run dev:client` | Run Vite only |
| `npm run dev:ai` | Run the local Express API only |
| `npm run lint` | Run the configured ESLint checks |
| `npm run typecheck -- --noEmit` | Check the configured TypeScript scope without generating JavaScript |
| `npm run build` | Build the frontend into `dist/` |
| `npm run preview` | Preview the built frontend |

`npm run preview` serves static frontend output. It does not start the Express
API or run Vercel functions.

## Deployment

[vercel.json](vercel.json) configures a Vite deployment with `npm run build`,
`dist/` output, serverless APIs, and client-side routing rewrites.

1. Import the repository into Vercel using the repository root.
2. Configure the browser Supabase connection and the required server environment
   variables for the features being deployed.
3. Set the deployed URLs in Supabase authentication settings and any configured
   payment webhooks.
4. Configure the external class scheduler if automation is needed.
5. Validate account roles, database/storage policies, API access controls, and
   enabled provider workflows in that environment.

The local Express process is a development runtime; Vercel uses the `api/`
functions instead.

## Verification

Local checks completed on **December 5, 2026**, using Node.js 24.11.0:

| Check | Result |
| --- | --- |
| `npm run lint` | Passed |
| `npm run typecheck -- --noEmit` | Passed |
| `npm run build` | Passed |

The TypeScript check currently covers `src/utils/**/*.ts`, as defined in
[jsconfig.json](jsconfig.json); the application is primarily JavaScript/JSX.
No automated unit or browser test script is currently defined in
[package.json](package.json). These checks establish lint compliance within
the configured scope and a successful frontend build, not complete integration
or end-to-end verification.

## Repository guide

```text
src/
  pages/                 Portal screens and feature pages
  components/            Shared UI and domain components
  api/                   Authentication, entity, AI, file, and provider clients
  lib/                   Academic rules, role access, data, PWA, and helpers
  pages.config.js        Lazy-loaded page registration

api/
  ai.js                  Vercel AI handler
  integrations.js        Vercel communication, ERP/SIS, and device handler
  live-classes/          Scheduled class automation handler
  payments/              Razorpay serverless handler

server/
  aiServer.js            Local Express API
  lib/                   Provider and automation implementations

public/                  PWA icons, manifest, service worker, and offline page
*.sql                    Supplemental database schemas and attendance policies
vercel.json              Build settings and deployment rewrites
INTEGRATIONS_SETUP.md    Provider and automation configuration
RAZORPAY_INTEGRATION.md  Razorpay configuration and current reconciliation limits
```

## Contributing

Keep changes scoped to a portal or service, reuse the shared API and UI
components, and run the verification commands above. Include any new environment
variables, schema changes, or provider requirements in the relevant documentation.

## License

A project license has not yet been specified; this repository does not include
a dedicated `LICENSE` file.
