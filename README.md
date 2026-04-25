# EduTrackX AI

[![Frontend](https://img.shields.io/badge/frontend-React%20%2B%20Vite-61dafb?style=for-the-badge)](#tech-stack)
[![Backend](https://img.shields.io/badge/backend-Node.js%20API-339933?style=for-the-badge)](#tech-stack)
[![Database](https://img.shields.io/badge/database-Supabase-3ecf8e?style=for-the-badge)](#integrations)
[![Status](https://img.shields.io/badge/status-production--ready-2563eb?style=for-the-badge)](#overview)

EduTrackX AI is a multi-portal academic management platform built for students, teachers, parents, and administrators. It brings together attendance, marks, assignments, study tools, communication, live classes, documents, fee operations, and AI-assisted workflows in one unified application.

This repository contains the full web platform, including the React frontend, local Node-based API server for development, and Vercel-ready serverless endpoints for production integrations.

## Overview

EduTrackX is designed to be the central operating system for an educational institution.

- Students can manage grades, assignments, attendance, study plans, materials, and live classes
- Teachers can manage attendance, marks, assignments, class scheduling, and student progress
- Parents can track attendance, results, alerts, fees, and live class activity
- Admins can monitor operations, manage documents, oversee integrations, and run institution-wide workflows

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Setup](#environment-setup)
- [Integrations](#integrations)
- [Deployment](#deployment)
- [Verification](#verification)
- [Git Workflow](#git-workflow)
- [License](#license)

## Features

### Academic Management

- Role-based portals for student, teacher, parent, and admin users
- Subject and marks tracking
- Gradebook and progress reporting
- Timetable management
- Terms, enrollments, classes, and sections
- Document generation and document issuance workflows

### Attendance

- Teacher attendance editor
- Student attendance visibility
- Parent attendance visibility
- QR and biometric-ready attendance capture endpoint
- Live session attendance handling for online classes
- Automated attendance-related alerts

### Learning and Productivity

- Assignments and submission workflows
- AI auto-grading support
- Study planner and study materials
- AI assistant for academic support
- Live classes and virtual classroom workflows

### Communication and Operations

- Notifications and messaging
- Parent alert workflows
- Fee scheduling and invoice tracking
- Integration center for provider readiness and delivery channels
- ERP/SIS sync support
- PWA support and offline-aware behavior

### AI and Automation

- AI-assisted study and academic insights
- AI grading workflows
- Live class reminder and finalization automation
- Communication delivery automation
- Gemini fallback handling for AI reliability

## Tech Stack

### Frontend

- React 18
- Vite
- React Router
- Tailwind CSS
- Radix UI
- TanStack Query
- Recharts

### Backend and APIs

- Node.js
- Express-style local API server
- Vercel serverless API routes
- Supabase
- Google Gemini API

### External Service Support

- WhatsApp Cloud API
- Resend
- Twilio
- Razorpay
- ERP/SIS provider APIs

## Project Structure

```text
src/
  components/        Reusable UI and domain components
  pages/             Route-level screens and portals
  lib/               Auth, helpers, automation, PWA, and shared logic
  api/               Frontend-side API clients
  pages.config.js    Auto-registered route configuration

api/
  ai/                AI endpoints
  integrations/      Communication, ERP, and attendance endpoints
  live-classes/      Automation endpoints
  payments/          Payment-related endpoints

public/
  sw.js              Service worker
```

## Getting Started

### Prerequisites

- Node.js 18 or newer
- npm

### Installation

```bash
npm install
```

### Run in development

Run frontend and local API server together:

```bash
npm run dev
```

Run only the frontend:

```bash
npm run dev:client
```

Run only the API server:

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

## Environment Setup

Create a local `.env` file for development and configure the same values in your production environment where needed.

Typical configuration groups include:

- Supabase
- Gemini AI
- Google authentication via Supabase
- Attendance automation secrets
- Communication provider credentials
- Payment provider credentials
- ERP/SIS connection settings

For full provider setup details, see [INTEGRATIONS_SETUP.md](</C:/Users/Shiva/Downloads/EDUTRACKX AI/INTEGRATIONS_SETUP.md>).

## Integrations

EduTrackX includes production-ready integration paths for:

- Supabase authentication, storage, and data access
- Google Gemini AI services
- WhatsApp Cloud API
- Resend email delivery
- Twilio SMS delivery
- Razorpay payment workflows
- ERP/SIS synchronization
- QR and biometric attendance devices

## Deployment

The application is configured for Vercel with:

- Vite frontend output
- API routes under `api/`
- SPA rewrites for client-side routing

### Production Build

```bash
npm run build
```

### Before Deployment

- Add required environment variables
- Verify Supabase auth and redirect settings
- Verify provider credentials for the features you want enabled
- Review payment and communication settings before going live

## Verification

Recommended pre-deploy verification:

```bash
npm run lint
npm run typecheck
npm run build
```

## Git Workflow

Typical GitHub update flow:

```bash
git status
git add .
git commit -m "Update EduTrackX"
git push origin main
```

## Development Notes

- The app includes PWA behavior, so stale service workers and cached assets can affect local testing
- Some production features remain dormant until external provider credentials are configured
- Live class automation can be triggered through the automation endpoint from an external scheduler

## License

This repository does not currently include a dedicated `LICENSE` file. Add one if you plan to publish or distribute the project under a specific license.
