import { normalizeRole } from "@/lib/portalData";

const THREADS_KEY = "edutrackx_shared_parent_teacher_threads";
const MESSAGES_KEY = "edutrackx_shared_parent_teacher_messages";

function hasStorage() {
  return typeof window !== "undefined" && Boolean(window.localStorage);
}

function safeParse(value, fallback) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function readStore(key) {
  if (!hasStorage()) return [];
  return safeParse(window.localStorage.getItem(key), []);
}

function writeStore(key, value) {
  if (!hasStorage()) return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

function lower(value) {
  return String(value || "").trim().toLowerCase();
}

function makeId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function nowIso() {
  return new Date().toISOString();
}

function sortThreads(threads = []) {
  return [...threads].sort((left, right) =>
    String(right.last_message_at || right.updated_date || right.created_date || "").localeCompare(
      String(left.last_message_at || left.updated_date || left.created_date || "")
    )
  );
}

function sanitizeThread(payload = {}) {
  return {
    id: payload.id,
    teacher_email: lower(payload.teacher_email),
    teacher_name: String(payload.teacher_name || "").trim(),
    parent_email: lower(payload.parent_email),
    parent_name: String(payload.parent_name || "").trim(),
    student_email: lower(payload.student_email),
    student_name: String(payload.student_name || "").trim(),
    subject_id: String(payload.subject_id || "").trim(),
    subject_name: String(payload.subject_name || "").trim(),
    class_name: String(payload.class_name || "").trim(),
    section_name: String(payload.section_name || "").trim(),
    escalated_to_admin: Boolean(payload.escalated_to_admin),
    escalation_reason: String(payload.escalation_reason || "").trim(),
    escalated_at: payload.escalated_at || "",
    escalated_by: lower(payload.escalated_by),
    escalated_by_name: String(payload.escalated_by_name || "").trim(),
    resolved_at: payload.resolved_at || "",
    resolved_by: lower(payload.resolved_by),
    resolved_by_name: String(payload.resolved_by_name || "").trim(),
    read_by: payload.read_by && typeof payload.read_by === "object" ? payload.read_by : {},
    last_message_at: payload.last_message_at || "",
    last_message_preview: String(payload.last_message_preview || "").trim(),
    last_message_sender_email: lower(payload.last_message_sender_email),
    last_message_sender_role: String(payload.last_message_sender_role || "").trim(),
    message_count: Number(payload.message_count || 0),
    source_record_ids: Array.isArray(payload.source_record_ids) ? payload.source_record_ids : [],
    updated_date: payload.updated_date || nowIso(),
    created_date: payload.created_date || nowIso(),
  };
}

function sanitizeMessage(payload = {}) {
  return {
    id: payload.id,
    thread_id: String(payload.thread_id || "").trim(),
    sender_email: lower(payload.sender_email),
    sender_name: String(payload.sender_name || "").trim(),
    sender_role: String(payload.sender_role || "").trim(),
    body: String(payload.body || "").trim(),
    template_key: String(payload.template_key || "").trim(),
    is_system: Boolean(payload.is_system),
    source_record_id: String(payload.source_record_id || "").trim(),
    created_date: payload.created_date || nowIso(),
  };
}

function findMatchingThread(threads = [], payload = {}) {
  const teacherEmail = lower(payload.teacher_email);
  const parentEmail = lower(payload.parent_email);
  const studentEmail = lower(payload.student_email);
  const subjectId = String(payload.subject_id || "").trim();
  const subjectName = String(payload.subject_name || "").trim().toLowerCase();

  return threads.find((thread) => {
    const sameParticipants =
      lower(thread.teacher_email) === teacherEmail &&
      lower(thread.parent_email) === parentEmail &&
      lower(thread.student_email) === studentEmail;

    if (!sameParticipants) {
      return false;
    }

    if (subjectId && String(thread.subject_id || "").trim() === subjectId) {
      return true;
    }

    return !subjectId && subjectName && String(thread.subject_name || "").trim().toLowerCase() === subjectName;
  });
}

function updateThreadSummary(thread, message) {
  const nextThread = sanitizeThread({
    ...thread,
    last_message_at: message.created_date,
    last_message_preview: message.body,
    last_message_sender_email: message.sender_email,
    last_message_sender_role: message.sender_role,
    message_count: Number(thread.message_count || 0) + 1,
    read_by: {
      ...(thread.read_by || {}),
      [message.sender_email]: message.created_date,
    },
    updated_date: message.created_date,
  });

  return nextThread;
}

function getThreadCounterpartyEmails(thread) {
  return [lower(thread.teacher_email), lower(thread.parent_email)].filter(Boolean);
}

export async function listParentTeacherThreads() {
  return sortThreads(readStore(THREADS_KEY));
}

export async function listParentTeacherMessages(threadId) {
  return readStore(MESSAGES_KEY)
    .filter((message) => String(message.thread_id) === String(threadId))
    .sort((left, right) => String(left.created_date || "").localeCompare(String(right.created_date || "")));
}

export async function createParentTeacherThread({ thread, message }) {
  const threads = readStore(THREADS_KEY).map(sanitizeThread);
  const messages = readStore(MESSAGES_KEY).map(sanitizeMessage);

  const sanitizedThread = sanitizeThread({
    ...thread,
    id: thread?.id || makeId(),
  });

  if (!sanitizedThread.teacher_email || !sanitizedThread.parent_email) {
    throw new Error("Both teacher and parent email are required to start a conversation.");
  }

  if (!sanitizedThread.student_name && !sanitizedThread.student_email) {
    throw new Error("Student context is required to start a parent-teacher conversation.");
  }

  const sanitizedMessage = sanitizeMessage({
    ...message,
    id: message?.id || makeId(),
    body: message?.body,
  });

  if (!sanitizedMessage.body) {
    throw new Error("Enter a message before starting the conversation.");
  }

  let existingThread = findMatchingThread(threads, sanitizedThread);

  if (!existingThread) {
    existingThread = sanitizedThread;
    threads.push(existingThread);
  }

  const nextMessage = sanitizeMessage({
    ...sanitizedMessage,
    id: sanitizedMessage.id || makeId(),
    thread_id: existingThread.id,
  });

  messages.push(nextMessage);

  const nextThread = updateThreadSummary(existingThread, nextMessage);
  const nextThreads = threads.map((threadRow) => (threadRow.id === existingThread.id ? nextThread : threadRow));

  writeStore(THREADS_KEY, nextThreads);
  writeStore(MESSAGES_KEY, messages);

  return { thread: nextThread, message: nextMessage };
}

export async function sendParentTeacherMessage(payload) {
  const threads = readStore(THREADS_KEY).map(sanitizeThread);
  const messages = readStore(MESSAGES_KEY).map(sanitizeMessage);
  const thread = threads.find((threadRow) => String(threadRow.id) === String(payload.thread_id));

  if (!thread) {
    throw new Error("Conversation thread not found.");
  }

  const message = sanitizeMessage({
    ...payload,
    id: payload?.id || makeId(),
  });

  if (!message.body) {
    throw new Error("Enter a reply before sending.");
  }

  messages.push(message);
  const nextThread = updateThreadSummary(thread, message);
  const nextThreads = threads.map((threadRow) => (threadRow.id === thread.id ? nextThread : threadRow));

  writeStore(THREADS_KEY, nextThreads);
  writeStore(MESSAGES_KEY, messages);

  return { thread: nextThread, message };
}

export async function markParentTeacherThreadRead(threadId, email) {
  const threads = readStore(THREADS_KEY).map(sanitizeThread);
  const targetEmail = lower(email);

  const nextThreads = threads.map((thread) => {
    if (String(thread.id) !== String(threadId)) {
      return thread;
    }

    return sanitizeThread({
      ...thread,
      read_by: {
        ...(thread.read_by || {}),
        [targetEmail]: nowIso(),
      },
      updated_date: nowIso(),
    });
  });

  writeStore(THREADS_KEY, nextThreads);
  return nextThreads.find((thread) => String(thread.id) === String(threadId)) || null;
}

export async function escalateParentTeacherThread(threadId, payload = {}) {
  const threads = readStore(THREADS_KEY).map(sanitizeThread);
  const nextThreads = threads.map((thread) => {
    if (String(thread.id) !== String(threadId)) {
      return thread;
    }

    return sanitizeThread({
      ...thread,
      escalated_to_admin: true,
      escalation_reason: payload.reason || thread.escalation_reason,
      escalated_at: nowIso(),
      escalated_by: payload.by_email,
      escalated_by_name: payload.by_name,
      resolved_at: "",
      resolved_by: "",
      resolved_by_name: "",
    });
  });

  writeStore(THREADS_KEY, nextThreads);
  return nextThreads.find((thread) => String(thread.id) === String(threadId)) || null;
}

export async function resolveParentTeacherThread(threadId, payload = {}) {
  const threads = readStore(THREADS_KEY).map(sanitizeThread);
  const nextThreads = threads.map((thread) => {
    if (String(thread.id) !== String(threadId)) {
      return thread;
    }

    return sanitizeThread({
      ...thread,
      escalated_to_admin: false,
      resolved_at: nowIso(),
      resolved_by: payload.by_email,
      resolved_by_name: payload.by_name,
    });
  });

  writeStore(THREADS_KEY, nextThreads);
  return nextThreads.find((thread) => String(thread.id) === String(threadId)) || null;
}

export async function syncLegacyParentCommunicationLogs(logs = []) {
  if (!Array.isArray(logs) || logs.length === 0) {
    return 0;
  }

  const threads = readStore(THREADS_KEY).map(sanitizeThread);
  const messages = readStore(MESSAGES_KEY).map(sanitizeMessage);
  let importedCount = 0;

  logs.forEach((log) => {
    const sourceRecordId = String(log.id || "").trim();
    if (!sourceRecordId) {
      return;
    }

    const alreadyImported = messages.some((message) => String(message.source_record_id) === sourceRecordId);
    if (alreadyImported) {
      return;
    }

    const legacyThread = sanitizeThread({
      teacher_email: log.teacher_email || log.created_by,
      teacher_name: log.teacher_name || "",
      parent_email: log.parent_email || "",
      student_email: log.student_email || "",
      student_name: log.student_name || "",
      subject_name: log.subject_name || "",
      source_record_ids: [sourceRecordId],
      created_date: log.created_date || nowIso(),
      updated_date: log.created_date || nowIso(),
    });

    if (!legacyThread.teacher_email || !legacyThread.parent_email) {
      return;
    }

    let existingThread = findMatchingThread(threads, legacyThread);

    if (!existingThread) {
      existingThread = sanitizeThread({
        ...legacyThread,
        id: legacyThread.id || makeId(),
      });
      threads.push(existingThread);
    }

    const legacyMessage = sanitizeMessage({
      id: makeId(),
      thread_id: existingThread.id,
      sender_email: log.teacher_email || log.created_by,
      sender_name: log.teacher_name || "",
      sender_role: "teacher",
      body: log.message || "",
      source_record_id: sourceRecordId,
      created_date: log.created_date || nowIso(),
    });

    messages.push(legacyMessage);

    const nextThread = updateThreadSummary(existingThread, legacyMessage);
    nextThread.source_record_ids = [...new Set([...(existingThread.source_record_ids || []), sourceRecordId])];

    const nextThreads = threads.map((thread) => (thread.id === existingThread.id ? nextThread : thread));
    threads.splice(0, threads.length, ...nextThreads);
    importedCount += 1;
  });

  writeStore(THREADS_KEY, threads);
  writeStore(MESSAGES_KEY, messages);
  return importedCount;
}

export function getVisibleParentTeacherThreads({ threads = [], user }) {
  const role = normalizeRole(user?.role);
  const email = lower(user?.email);

  if (role === "admin") {
    return sortThreads(threads);
  }

  if (role === "teacher") {
    return sortThreads(threads.filter((thread) => lower(thread.teacher_email) === email));
  }

  if (role === "parent") {
    return sortThreads(threads.filter((thread) => lower(thread.parent_email) === email));
  }

  return [];
}

export function threadHasUnreadForUser(thread = {}, email = "") {
  const targetEmail = lower(email);
  const lastMessageAt = String(thread.last_message_at || "");
  const lastReadAt = String(thread.read_by?.[targetEmail] || "");

  if (!lastMessageAt) {
    return false;
  }

  if (lower(thread.last_message_sender_email) === targetEmail) {
    return false;
  }

  return !lastReadAt || lastReadAt < lastMessageAt;
}

export function getThreadReadReceipt(thread = {}, email = "") {
  return thread.read_by?.[lower(email)] || "";
}

export function buildParentTeacherMessageTemplates(context = {}) {
  const studentName = context.studentName || "your child";
  const subjectName = context.subjectName || "class";

  return {
    teacher: [
      {
        key: "progress-update",
        label: "Progress Update",
        body: `Hello, I wanted to share a quick update about ${studentName}. There has been recent progress in ${subjectName}, and I would like to keep the support consistent at home this week.`,
      },
      {
        key: "attendance-concern",
        label: "Attendance Concern",
        body: `Hello, I am concerned about ${studentName}'s attendance pattern in ${subjectName}. Please review attendance with them and let me know if any support is needed from school.`,
      },
      {
        key: "meeting-request",
        label: "Meeting Request",
        body: `Hello, I would like to schedule a short parent-teacher check-in about ${studentName}'s progress in ${subjectName}. Please let me know a convenient time.`,
      },
    ],
    parent: [
      {
        key: "clarification-request",
        label: "Clarification Request",
        body: `Hello teacher, I would like a quick update about ${studentName}'s performance in ${subjectName}. Please share anything we should reinforce at home.`,
      },
      {
        key: "home-support",
        label: "Home Support",
        body: `Hello teacher, we are helping ${studentName} at home and would appreciate guidance on the most important focus areas in ${subjectName} this week.`,
      },
      {
        key: "meeting-request",
        label: "Meeting Request",
        body: `Hello teacher, I would like to arrange a short meeting regarding ${studentName}'s progress in ${subjectName}. Please suggest a suitable time.`,
      },
    ],
    admin: [
      {
        key: "resolution-note",
        label: "Resolution Note",
        body: `Admin note: this thread has been reviewed. Please continue the discussion here if further follow-up is needed.`,
      },
    ],
  };
}

export function getThreadCounterpartyLabel(thread = {}, role = "teacher") {
  const normalizedRole = normalizeRole(role);

  if (normalizedRole === "teacher") {
    return thread.parent_name || thread.parent_email || "Parent";
  }

  if (normalizedRole === "parent") {
    return thread.teacher_name || thread.teacher_email || "Teacher";
  }

  return `${thread.teacher_name || thread.teacher_email || "Teacher"} and ${thread.parent_name || thread.parent_email || "Parent"}`;
}

export function getThreadStudentLabel(thread = {}) {
  return thread.student_name || thread.student_email || "Student";
}

export function getCounterpartyEmail(thread = {}, role = "teacher") {
  const normalizedRole = normalizeRole(role);
  if (normalizedRole === "teacher") return lower(thread.parent_email);
  if (normalizedRole === "parent") return lower(thread.teacher_email);
  return "";
}

export function getThreadParticipantEmails(thread = {}) {
  return getThreadCounterpartyEmails(thread);
}
