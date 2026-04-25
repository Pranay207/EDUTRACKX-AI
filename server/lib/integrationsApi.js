import { createClient } from "@supabase/supabase-js";

const DEFAULT_TIMEOUT_MS = Number(process.env.INTEGRATION_API_TIMEOUT_MS || 12000);
const WHATSAPP_GRAPH_API_VERSION = process.env.WHATSAPP_GRAPH_API_VERSION || "v20.0";

function env(name, fallback = "") {
  return String(process.env[name] || fallback).trim();
}

function requireValue(value, message) {
  if (!String(value || "").trim()) {
    throw new Error(message);
  }
  return String(value).trim();
}

function trimSlash(value) {
  return String(value || "").replace(/\/+$/, "");
}

function ensurePath(value, fallback = "/") {
  const path = String(value || fallback).trim() || fallback;
  return path.startsWith("/") ? path : `/${path}`;
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function textToHtml(value) {
  return escapeHtml(value)
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${paragraph.replace(/\n/g, "<br />")}</p>`)
    .join("");
}

async function fetchWithTimeout(url, options = {}) {
  const timeoutMs = Number(options.timeoutMs || DEFAULT_TIMEOUT_MS);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

async function parseProviderResponse(response, fallbackMessage = "Integration provider request failed.") {
  const rawText = await response.text();
  const payload = rawText
    ? (() => {
        try {
          return JSON.parse(rawText);
        } catch {
          return { message: rawText };
        }
      })()
    : {};

  if (!response.ok) {
    const description =
      payload?.error?.message ||
      payload?.error?.description ||
      payload?.message ||
      payload?.detail ||
      fallbackMessage;
    throw new Error(description);
  }

  return payload;
}

export function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(payload));
}

export function methodNotAllowed(res, allowed = "POST") {
  res.setHeader("Allow", allowed);
  return sendJson(res, 405, { error: `Method not allowed. Use ${allowed}.` });
}

export async function readRawBody(req) {
  if (req.body) {
    if (Buffer.isBuffer(req.body)) return req.body;
    if (typeof req.body === "string") return Buffer.from(req.body);
    return Buffer.from(JSON.stringify(req.body));
  }

  const chunks = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  return Buffer.concat(chunks);
}

export async function readJsonBody(req) {
  const rawBody = await readRawBody(req);
  if (!rawBody.length) {
    return { rawBody, body: {} };
  }

  return {
    rawBody,
    body: JSON.parse(rawBody.toString("utf8")),
  };
}

export function normalizePhoneNumber(value, { e164 = false } = {}) {
  const countryCode = env("WHATSAPP_DEFAULT_COUNTRY_CODE", "91").replace(/\D/g, "");
  const raw = String(value || "").trim();
  const hasPlus = raw.startsWith("+");
  let digits = raw.replace(/\D/g, "");

  if (!digits) {
    return "";
  }

  if (digits.length === 10 && countryCode) {
    digits = `${countryCode}${digits}`;
  }

  if (e164) {
    return hasPlus ? `+${digits}` : `+${digits}`;
  }

  return digits;
}

export function getIntegrationStatus() {
  const whatsappEnabled = Boolean(env("WHATSAPP_ACCESS_TOKEN") && env("WHATSAPP_PHONE_NUMBER_ID"));
  const emailEnabled = Boolean(env("RESEND_API_KEY") && env("EMAIL_FROM"));
  const smsEnabled = Boolean(env("TWILIO_ACCOUNT_SID") && env("TWILIO_AUTH_TOKEN") && env("TWILIO_FROM_NUMBER"));
  const erpEnabled = Boolean(env("ERP_SIS_BASE_URL"));
  const biometricEnabled = Boolean(env("BIOMETRIC_DEVICE_SHARED_SECRET"));

  return {
    whatsapp: {
      key: "whatsapp",
      provider: "meta_whatsapp_cloud",
      enabled: whatsappEnabled,
      configured: whatsappEnabled,
    },
    email: {
      key: "email",
      provider: "resend",
      enabled: emailEnabled,
      configured: emailEnabled,
    },
    sms: {
      key: "sms",
      provider: "twilio",
      enabled: smsEnabled,
      configured: smsEnabled,
    },
    erpSis: {
      key: "erp_sis",
      provider: "generic_rest",
      enabled: erpEnabled,
      configured: erpEnabled,
      studentsPath: env("ERP_SIS_STUDENTS_PATH", "/students"),
      subjectsPath: env("ERP_SIS_SUBJECTS_PATH", "/subjects"),
    },
    biometric: {
      key: "attendance_capture",
      provider: "device_gateway",
      enabled: biometricEnabled,
      configured: biometricEnabled,
    },
  };
}

export async function sendWhatsAppText({ to, message }) {
  const token = requireValue(env("WHATSAPP_ACCESS_TOKEN"), "WhatsApp access token is not configured.");
  const phoneNumberId = requireValue(env("WHATSAPP_PHONE_NUMBER_ID"), "WhatsApp phone number ID is not configured.");
  const recipient = requireValue(normalizePhoneNumber(to), "WhatsApp recipient phone number is required.");
  const body = requireValue(message, "WhatsApp message body is required.");

  const response = await fetchWithTimeout(
    `https://graph.facebook.com/${WHATSAPP_GRAPH_API_VERSION}/${phoneNumberId}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: recipient,
        type: "text",
        text: {
          preview_url: false,
          body,
        },
      }),
    }
  );

  const payload = await parseProviderResponse(response, "WhatsApp message could not be sent.");
  return {
    provider: "meta_whatsapp_cloud",
    messageId: payload?.messages?.[0]?.id || "",
    status: "sent",
    raw: payload,
  };
}

export async function sendEmail({ to, title, message, html }) {
  const apiKey = requireValue(env("RESEND_API_KEY"), "Resend API key is not configured.");
  const from = requireValue(env("EMAIL_FROM"), "Email sender is not configured.");
  const recipient = requireValue(to, "Email recipient is required.");
  const subject = requireValue(title, "Email subject is required.");
  const text = requireValue(message, "Email message body is required.");

  const response = await fetchWithTimeout("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [recipient],
      subject,
      html: html || textToHtml(text),
      text,
    }),
  });

  const payload = await parseProviderResponse(response, "Email could not be sent.");
  return {
    provider: "resend",
    messageId: payload?.id || "",
    status: "sent",
    raw: payload,
  };
}

export async function sendSms({ to, message }) {
  const accountSid = requireValue(env("TWILIO_ACCOUNT_SID"), "Twilio account SID is not configured.");
  const authToken = requireValue(env("TWILIO_AUTH_TOKEN"), "Twilio auth token is not configured.");
  const from = requireValue(env("TWILIO_FROM_NUMBER"), "Twilio sender number is not configured.");
  const recipient = requireValue(normalizePhoneNumber(to, { e164: true }), "SMS recipient phone number is required.");
  const body = requireValue(message, "SMS message body is required.");
  const credentials = Buffer.from(`${accountSid}:${authToken}`).toString("base64");
  const form = new URLSearchParams({
    From: from,
    To: recipient,
    Body: body,
  });

  const response = await fetchWithTimeout(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form.toString(),
  });

  const payload = await parseProviderResponse(response, "SMS could not be sent.");
  return {
    provider: "twilio",
    messageId: payload?.sid || "",
    status: payload?.status || "sent",
    raw: payload,
  };
}

export async function deliverMessage({ channel, to, title, message, html }) {
  const normalizedChannel = String(channel || "in_app").trim().toLowerCase();

  if (normalizedChannel === "in_app") {
    return {
      provider: "edutrackx_in_app",
      messageId: "",
      status: "queued",
    };
  }

  if (normalizedChannel === "whatsapp") {
    return sendWhatsAppText({ to, message });
  }

  if (normalizedChannel === "email") {
    return sendEmail({ to, title, message, html });
  }

  if (normalizedChannel === "sms") {
    return sendSms({ to, message });
  }

  throw new Error(`Unsupported communication channel: ${channel}`);
}

async function fetchErpResource(resourcePath) {
  const baseUrl = requireValue(env("ERP_SIS_BASE_URL"), "ERP/SIS base URL is not configured.");
  const apiKey = env("ERP_SIS_API_KEY");
  const response = await fetchWithTimeout(`${trimSlash(baseUrl)}${ensurePath(resourcePath)}`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
    },
  });

  return parseProviderResponse(response, "ERP/SIS resource could not be synced.");
}

function normalizeErpPayload(payload = {}) {
  const students = Array.isArray(payload.students)
    ? payload.students
    : Array.isArray(payload.data?.students)
      ? payload.data.students
      : Array.isArray(payload)
        ? payload
        : [];
  const subjects = Array.isArray(payload.subjects)
    ? payload.subjects
    : Array.isArray(payload.data?.subjects)
      ? payload.data.subjects
      : [];

  return {
    students,
    subjects,
    studentCount: students.length,
    subjectCount: subjects.length,
  };
}

export async function syncErpSis({ payload } = {}) {
  if (payload && typeof payload === "object" && (payload.students || payload.subjects || Array.isArray(payload))) {
    return {
      source: "manual_payload",
      ...normalizeErpPayload(payload),
    };
  }

  const [studentsPayload, subjectsPayload] = await Promise.all([
    fetchErpResource(env("ERP_SIS_STUDENTS_PATH", "/students")),
    fetchErpResource(env("ERP_SIS_SUBJECTS_PATH", "/subjects")),
  ]);

  const students = normalizeErpPayload(studentsPayload).students;
  const subjects = normalizeErpPayload({ subjects: subjectsPayload?.subjects || subjectsPayload?.data || subjectsPayload }).subjects;

  return {
    source: "live_erp_sis",
    students,
    subjects,
    studentCount: students.length,
    subjectCount: subjects.length,
    syncedAt: new Date().toISOString(),
  };
}

export function normalizeDeviceCaptureEvent(body = {}) {
  const expectedSecret = requireValue(
    env("BIOMETRIC_DEVICE_SHARED_SECRET"),
    "Biometric device shared secret is not configured."
  );
  const providedSecret = String(body.device_secret || body.secret || body.token || "").trim();

  if (!providedSecret || providedSecret !== expectedSecret) {
    throw new Error("Device attendance capture secret is invalid.");
  }

  const capturedAt = body.captured_at || body.capturedAt || new Date().toISOString();
  const status = String(body.status || "present").trim().toLowerCase();
  const allowedStatus = ["present", "late", "absent", "excused"].includes(status) ? status : "present";

  return {
    trusted: true,
    capture_source: body.capture_source || "biometric_device",
    device_id: body.device_id || body.deviceId || "",
    student_email: body.student_email || body.studentEmail || "",
    student_id: body.student_id || body.studentId || "",
    roll_number: body.roll_number || body.rollNumber || "",
    subject_id: body.subject_id || body.subjectId || "",
    class_name: body.class_name || body.className || "",
    section_name: body.section_name || body.sectionName || "",
    status: allowedStatus,
    date: String(body.date || capturedAt).slice(0, 10),
    captured_at: capturedAt,
  };
}

export function hasSupabaseServerAccess() {
  return Boolean((env("SUPABASE_URL") || env("VITE_SUPABASE_URL")) && env("SUPABASE_SERVICE_ROLE_KEY"));
}

export function createSupabaseAdminClient() {
  const url = requireValue(
    env("SUPABASE_URL") || env("VITE_SUPABASE_URL"),
    "Supabase URL is not configured for server-side attendance persistence."
  );
  const serviceRoleKey = requireValue(
    env("SUPABASE_SERVICE_ROLE_KEY"),
    "Supabase service role key is not configured for server-side attendance persistence."
  );

  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function lower(value) {
  return String(value || "").trim().toLowerCase();
}

function sameCapturedStudent(row = {}, event = {}) {
  const eventEmail = lower(event.student_email);
  const eventId = lower(event.student_id);
  const eventRoll = lower(event.roll_number);
  const rowEmail = lower(row.student_email || row.studentEmail || row.created_by);
  const rowId = lower(row.student_id || row.studentId || row.created_by_id);
  const rowRoll = lower(row.roll_number || row.rollNumber);

  return Boolean(
    (eventEmail && rowEmail && eventEmail === rowEmail) ||
      (eventId && rowId && eventId === rowId) ||
      (eventRoll && rowRoll && eventRoll === rowRoll)
  );
}

export async function persistAttendanceCaptureEvent(event = {}) {
  if (!hasSupabaseServerAccess()) {
    return {
      persisted: false,
      reason: "server_database_not_configured",
    };
  }

  const subjectId = requireValue(event.subject_id, "Device attendance capture requires a subject_id.");
  if (!event.student_email && !event.student_id && !event.roll_number) {
    throw new Error("Device attendance capture requires student_email, student_id, or roll_number.");
  }

  const supabase = createSupabaseAdminClient();
  const { data: enrollments, error: enrollmentError } = await supabase
    .from("Enrollment")
    .select("*")
    .eq("subject_id", subjectId);

  if (enrollmentError) {
    throw enrollmentError;
  }

  const enrollment = (enrollments || []).find(
    (row) => String(row.status || "").toLowerCase() !== "dropped" && sameCapturedStudent(row, event)
  );

  if (!enrollment) {
    throw new Error("Student is not actively enrolled in this class, so attendance was not saved.");
  }

  const studentEmail = event.student_email || enrollment.student_email || enrollment.studentEmail || enrollment.created_by || "";
  const studentId = event.student_id || enrollment.student_id || enrollment.studentId || enrollment.created_by_id || "";
  const rollNumber = event.roll_number || enrollment.roll_number || enrollment.rollNumber || "";

  const attendancePayload = {
    subject_id: subjectId,
    date: event.date,
    status: event.status,
    student_email: studentEmail,
    student_name: enrollment.student_name || enrollment.studentName || "",
    student_id: studentId,
    roll_number: rollNumber,
    class_name: event.class_name || enrollment.class_name || enrollment.className || "",
    section_name: event.section_name || enrollment.section_name || enrollment.sectionName || "",
    capture_source: event.capture_source,
    device_id: event.device_id,
    captured_at: event.captured_at,
    trusted_capture: true,
    attendance_method: "device_gateway",
  };

  const { data: existingRecords, error: existingError } = await supabase
    .from("AttendanceRecord")
    .select("*")
    .eq("subject_id", subjectId)
    .eq("date", event.date);

  if (existingError) {
    throw existingError;
  }

  const existingRecord = (existingRecords || []).find((row) => sameCapturedStudent(row, attendancePayload));

  if (existingRecord?.id) {
    const { data, error } = await supabase
      .from("AttendanceRecord")
      .update(attendancePayload)
      .eq("id", existingRecord.id)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return {
      persisted: true,
      operation: "updated",
      attendanceRecord: data,
    };
  }

  const { data, error } = await supabase.from("AttendanceRecord").insert(attendancePayload).select().single();

  if (error) {
    throw error;
  }

  return {
    persisted: true,
    operation: "created",
    attendanceRecord: data,
  };
}
