# EduTrackX Production Integrations

This project now has provider-ready backend routes for communication, ERP/SIS sync, and trusted attendance capture. Add these values in Vercel under Project Settings -> Environment Variables, and also in local `.env` when testing with `npm run dev`.

## Communication Delivery

### WhatsApp Business Cloud API

Required variables:

```env
WHATSAPP_GRAPH_API_VERSION=v20.0
WHATSAPP_ACCESS_TOKEN=your_meta_whatsapp_cloud_access_token
WHATSAPP_PHONE_NUMBER_ID=your_phone_number_id
WHATSAPP_DEFAULT_COUNTRY_CODE=91
```

Used by:

- Broadcast Composer when channel is WhatsApp
- Assignment and exam reminder automation when parent phone numbers exist
- Attendance alert workflows that use delivery logs

### Email With Resend

Required variables:

```env
RESEND_API_KEY=your_resend_api_key
EMAIL_FROM="EduTrackX <noreply@yourdomain.com>"
```

Used by:

- Broadcast Composer when channel is Email
- Announcement Center when channel is Email

### SMS With Twilio

Required variables:

```env
TWILIO_ACCOUNT_SID=your_twilio_account_sid
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_FROM_NUMBER=+10000000000
```

Used by:

- Broadcast Composer when channel is SMS
- Backup urgent communication flows

## ERP/SIS Sync

Required variables:

```env
ERP_SIS_BASE_URL=https://your-erp.example.com/api
ERP_SIS_API_KEY=your_erp_api_key
ERP_SIS_STUDENTS_PATH=/students
ERP_SIS_SUBJECTS_PATH=/subjects
```

Used by:

- Integration Center -> ERP / SIS Sync Workspace -> Run Live ERP/SIS Sync

The live sync pulls students and subjects from the configured paths and stages a sync job in EduTrackX for review.

## QR/Biometric Attendance Capture

Required variables:

```env
BIOMETRIC_DEVICE_SHARED_SECRET=replace_with_a_long_random_secret
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
```

Device endpoint:

```text
POST /api/integrations/attendance-capture
```

Example payload:

```json
{
  "device_secret": "replace_with_a_long_random_secret",
  "device_id": "gate-device-01",
  "subject_id": "subject-id",
  "student_email": "student@example.com",
  "roll_number": "12",
  "status": "present",
  "captured_at": "2026-04-18T09:30:00.000Z"
}
```

The server validates the shared secret, confirms the student is actively enrolled in the subject, and creates or updates the `AttendanceRecord`.

## Live Class Automation

Required variables:

```env
CRON_SECRET=replace_with_a_long_random_secret_for_automation
```

Automation endpoint:

```text
GET /api/live-classes/automation
```

What it does:

- Sends 15-minute reminders for due live classes
- Marks classes as `live` when the start time is reached
- Finalizes ended classes by saving present, late, and absent attendance
- Creates parent absence alerts and communication logs for newly absent students

Scheduler setup:

Call `GET /api/live-classes/automation` from any external scheduler you trust and include the `Authorization: Bearer <CRON_SECRET>` header when `CRON_SECRET` is set.

Examples:
- GitHub Actions scheduled workflow
- UptimeRobot heartbeat
- cron-job.org
- your own backend scheduler

## Frontend Status

Admin users can check readiness in:

```text
Integration & Communication Center
```

Each provider shows `Ready` only after the matching server-side variables are present.
