const SESSION_STORAGE_KEY = "edutrackx_live_attendance_sessions";
const CHECKIN_STORAGE_KEY = "edutrackx_live_attendance_checkins";
export const ATTENDANCE_CODE_ROTATION_SECONDS = 15;

function safeParse(value, fallback) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function canUseStorage() {
  return typeof window !== "undefined" && Boolean(window.localStorage);
}

function readStorage(key) {
  if (!canUseStorage()) {
    return [];
  }

  return safeParse(window.localStorage.getItem(key), []);
}

function writeStorage(key, value) {
  if (!canUseStorage()) {
    return;
  }

  window.localStorage.setItem(key, JSON.stringify(value));
}

function makeId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function normalize(value) {
  return String(value || "").trim().toLowerCase();
}

function hashCode(value) {
  const input = String(value || "");
  let hash = 0;
  for (let index = 0; index < input.length; index += 1) {
    hash = (hash * 31 + input.charCodeAt(index)) % 1000000;
  }
  return String(Math.abs(hash)).padStart(6, "0").slice(-6);
}

function getRotationSlice(atTime = Date.now()) {
  return Math.floor(atTime / (ATTENDANCE_CODE_ROTATION_SECONDS * 1000));
}

function sameStudent(left = {}, right = {}) {
  const leftEmail = normalize(left.student_email || left.studentEmail);
  const rightEmail = normalize(right.student_email || right.studentEmail);
  const leftId = normalize(left.student_id || left.studentId);
  const rightId = normalize(right.student_id || right.studentId);

  return Boolean((leftEmail && rightEmail && leftEmail === rightEmail) || (leftId && rightId && leftId === rightId));
}

export function listAttendanceSessions() {
  return readStorage(SESSION_STORAGE_KEY);
}

export function createAttendanceSession(payload) {
  const sessions = listAttendanceSessions();
  const record = {
    id: makeId(),
    created_date: new Date().toISOString(),
    status: "open",
    ...payload,
  };
  writeStorage(SESSION_STORAGE_KEY, [record, ...sessions]);
  return record;
}

export function buildDynamicAttendanceCode(session, atTime = Date.now()) {
  const sessionSeed =
    session?.code ||
    session?.seed_code ||
    session?.seedCode ||
    session?.id ||
    session?.subject_id ||
    "";
  return hashCode(`${sessionSeed}:${getRotationSlice(atTime)}`);
}

export function getAttendanceCodeTimeLeft(atTime = Date.now()) {
  const rotationMs = ATTENDANCE_CODE_ROTATION_SECONDS * 1000;
  const remaining = rotationMs - (atTime % rotationMs);
  return Math.ceil(remaining / 1000);
}

export function validateAttendanceCode(session, candidateCode, atTime = Date.now()) {
  const normalizedCandidate = normalize(candidateCode);
  if (!normalizedCandidate) {
    return null;
  }

  const currentCode = normalize(buildDynamicAttendanceCode(session, atTime));
  if (normalizedCandidate === currentCode) {
    return { valid: true, sliceOffset: 0, suspiciousReasons: [] };
  }

  const previousCode = normalize(buildDynamicAttendanceCode(session, atTime - ATTENDANCE_CODE_ROTATION_SECONDS * 1000));
  if (normalizedCandidate === previousCode) {
    return {
      valid: true,
      sliceOffset: -1,
      suspiciousReasons: ["Used a recently expired rotating code"],
    };
  }

  return null;
}

export function collectBrowserAttendanceProof() {
  if (typeof window === "undefined") {
    return {
      online: false,
      connectionType: "unknown",
      effectiveType: "unknown",
      networkVerified: false,
      suspiciousReasons: ["Browser network proof unavailable"],
    };
  }

  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const connectionType = String(connection?.type || "unknown").toLowerCase();
  const effectiveType = String(connection?.effectiveType || "unknown").toLowerCase();
  const suspiciousReasons = [];
  let networkVerified = false;

  if (!navigator.onLine) {
    suspiciousReasons.push("Browser reports this device is offline");
  }

  if (connectionType === "wifi") {
    networkVerified = true;
  } else if (connectionType !== "unknown") {
    suspiciousReasons.push(`Connected through ${connectionType}, not confirmed school Wi-Fi`);
  } else {
    suspiciousReasons.push("Network type could not be verified in this browser");
  }

  return {
    online: Boolean(navigator.onLine),
    connectionType,
    effectiveType,
    userAgent: String(navigator.userAgent || "").slice(0, 180),
    language: String(navigator.language || ""),
    platform: String(navigator.platform || ""),
    networkVerified,
    suspiciousReasons,
  };
}

export function updateAttendanceSession(id, payload) {
  const sessions = listAttendanceSessions();
  const nextSessions = sessions.map((session) =>
    String(session.id) === String(id)
      ? { ...session, ...payload, updated_date: new Date().toISOString() }
      : session
  );
  writeStorage(SESSION_STORAGE_KEY, nextSessions);
  return nextSessions.find((session) => String(session.id) === String(id)) || null;
}

export function listAttendanceCheckins() {
  return readStorage(CHECKIN_STORAGE_KEY);
}

export function createAttendanceCheckin(payload) {
  const checkins = listAttendanceCheckins();
  const duplicate = checkins.find(
    (checkin) =>
      String(checkin.attendance_session_id || "") === String(payload.attendance_session_id || "") &&
      sameStudent(checkin, payload)
  );

  if (duplicate && String(duplicate.status || "").toLowerCase() !== "rejected") {
    throw new Error("This student has already checked in for the live attendance session.");
  }

  const record = {
    id: makeId(),
    created_date: new Date().toISOString(),
    ...payload,
  };
  writeStorage(CHECKIN_STORAGE_KEY, [record, ...checkins]);
  return record;
}

export function updateAttendanceCheckin(id, payload) {
  const checkins = listAttendanceCheckins();
  const nextCheckins = checkins.map((checkin) =>
    String(checkin.id) === String(id)
      ? { ...checkin, ...payload, updated_date: new Date().toISOString() }
      : checkin
  );
  writeStorage(CHECKIN_STORAGE_KEY, nextCheckins);
  return nextCheckins.find((checkin) => String(checkin.id) === String(id)) || null;
}

export function deleteAttendanceCheckin(id) {
  const checkins = listAttendanceCheckins();
  writeStorage(
    CHECKIN_STORAGE_KEY,
    checkins.filter((checkin) => String(checkin.id) !== String(id))
  );
}
