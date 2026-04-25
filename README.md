# EduTrackX AI

EduTrackX AI is a modern academic management platform for students, teachers, parents, and school administrators. It combines academic operations, communication workflows, attendance, fee tracking, documents, timetable management, live classes, and AI-assisted learning tools in a single web application.

The project is built as a Vite + React frontend with provider-ready backend endpoints for AI services, communication delivery, ERP/SIS sync, attendance capture, and payment workflows.

## Overview

EduTrackX is designed as a multi-portal education system:

- Student portal for grades, attendance, assignments, study planning, materials, AI assistance, and live classes
- Teacher portal for attendance, marks, assignments, class scheduling, live session monitoring, and student oversight
- Parent portal for attendance, grades, alerts, fees, live class visibility, and communication
- Admin portal for institution-wide monitoring, integrations, communication workflows, documents, and operations

## Core Features

- Role-based login flows for student, teacher, parent, and admin access
- Dashboard experiences tailored to each role
- Subject and marks management
- Attendance management with teacher workflows and student visibility
- QR and biometric-ready attendance capture APIs
- Enrollments, terms, classes, and sections
- Assignments, grading workflows, and AI auto-grading support
- Study planner, study materials, and AI assistant tools
- Timetable and live class scheduling
- Virtual classroom and live session tracking
- Parent alerts and communication records
- Fee schedules, invoice tracking, and online payment integration paths
- Document issuance and reporting workflows
- PWA support for installability and offline-ready behavior
- Integration center for provider readiness and communication operations

## AI and Automation

EduTrackX includes AI-assisted flows and production automation support:

- AI study support and academic insights
- AI-assisted grading and feedback workflows
- Live class reminder and finalization automation
- Assignment and attendance communication workflows
- Provider fallback handling for Gemini-based AI services

## Tech Stack

### Frontend

- React 18
- Vite
- React Router
- Tailwind CSS
- Radix UI
- TanStack Query
- Recharts

### Backend and Services

- Node.js
- Express-style API handlers for local development
- Vercel serverless API routes
- Supabase for auth, storage, and data access
- Google Gemini API for AI features
- Razorpay integration path for payments
- Resend, Twilio, and WhatsApp Cloud API integration support

## Project Structure

```text
src/
  components/        Reusable UI and domain components
  pages/             Route-level pages for each portal
  lib/               Shared utilities, auth, automation, and app helpers
  api/               Frontend API clients
  pages.config.js    Auto-registered page configuration

api/
  ai/                AI endpoints
  integrations/      Communication, ERP, and attendance capture endpoints
  live-classes/      Automation endpoints
  payments/          Razorpay-related endpoints

public/
  sw.js              Service worker
```

## Local Development

### Prerequisites

- Node.js 18+ recommended
- npm

### Install

```bash
npm install
```

### Run the project

Start both the frontend and local AI/API server:

```bash
npm run dev
```

Run the frontend only:

```bash
npm run dev:client
```

Run the backend/API server only:

```bash
npm run dev:ai
```

## Available Scripts

```bash
npm run dev
npm run dev:client
npm run dev:ai
npm run build
npm run lint
npm run typecheck
npm run preview
```

## Environment Configuration

Project secrets should be stored in `.env` locally and in your deployment platform environment settings for production.

Common categories used by this project:

- Supabase configuration
- Google Gemini API configuration
- Google sign-in configuration through Supabase
- Razorpay configuration
- WhatsApp, Email, and SMS provider credentials
- ERP/SIS API configuration
- Attendance automation and device secrets

For production integration variables and examples, see [INTEGRATIONS_SETUP.md](</C:/Users/Shiva/Downloads/EDUTRACKX AI/INTEGRATIONS_SETUP.md>).

## Deployment

The project is configured for Vercel with a Vite frontend build and API routes under `api/`.

### Production build

```bash
npm run build
```

### Before deploying

- Add required environment variables in your hosting platform
- Verify provider keys for the features you want enabled
- Confirm Supabase auth and redirect URLs are configured
- Confirm API endpoints and payment configuration are production-safe

## Integrations

EduTrackX supports production-ready integration paths for:

- Supabase
- Google Gemini
- WhatsApp Cloud API
- Resend email delivery
- Twilio SMS delivery
- Razorpay payments
- ERP/SIS sync
- QR or biometric attendance capture devices

## Live Class Automation

Live class automation is exposed through:

```text
GET /api/live-classes/automation
```

This endpoint can be triggered from an external scheduler to:

- send reminders
- activate scheduled live classes
- finalize attendance after classes end
- generate absence-related alerts

## Quality Checks

Recommended verification before pushing or deploying:

```bash
npm run lint
npm run typecheck
npm run build
```

## Git Workflow

Typical update flow:

```bash
git status
git add .
git commit -m "Update EduTrackX"
git push origin main
```

## Notes

- The app includes PWA and offline-aware functionality, so cached assets and service workers should be handled carefully during development
- Development and production behavior can differ for service worker registration and provider-backed features
- Some advanced features require external provider credentials before they are fully live

## License

This repository currently does not define a separate license file. Add a `LICENSE` file if you want to publish or distribute the project under a specific license.
