import { normalizeId, normalizeRole } from "@/lib/portalData";

const TIMETABLE_STORAGE_KEY = "edutrackx_shared_timetable_slots";

export const TIMETABLE_DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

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

function readSlots() {
  if (!hasStorage()) return [];
  return safeParse(window.localStorage.getItem(TIMETABLE_STORAGE_KEY), []);
}

function writeSlots(slots) {
  if (!hasStorage()) return;
  window.localStorage.setItem(TIMETABLE_STORAGE_KEY, JSON.stringify(slots));
}

function makeId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function lower(value) {
  return String(value || "").trim().toLowerCase();
}

function emailLocalPart(value) {
  const normalized = lower(value);
  if (!normalized.includes("@")) return normalized;
  return normalized.split("@")[0];
}

function timeToMinutes(value) {
  const [hours, minutes] = String(value || "")
    .split(":")
    .map((part) => Number(part));

  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return NaN;
  }

  return hours * 60 + minutes;
}

function formatTimeValue(value) {
  const normalized = String(value || "").trim();
  if (!/^\d{2}:\d{2}$/.test(normalized)) {
    return normalized;
  }
  return normalized;
}

function sanitizeSlotPayload(payload = {}) {
  return {
    id: payload.id,
    subject_id: normalizeId(payload.subject_id || payload.subjectId),
    subject_name: String(payload.subject_name || payload.subjectName || "").trim(),
    teacher_email: String(payload.teacher_email || "").trim().toLowerCase(),
    teacher_name: String(payload.teacher_name || payload.teacherName || payload.teacher || "").trim(),
    class_name: String(payload.class_name || payload.className || "").trim(),
    section_name: String(payload.section_name || payload.sectionName || "").trim(),
    day_of_week: String(payload.day_of_week || payload.dayOfWeek || "").trim(),
    start_time: formatTimeValue(payload.start_time),
    end_time: formatTimeValue(payload.end_time),
    room: String(payload.room || "").trim(),
    attendance_mode: String(payload.attendance_mode || payload.attendanceMode || "offline").trim().toLowerCase(),
    meeting_link: String(payload.meeting_link || payload.meetingLink || "").trim(),
    notes: String(payload.notes || "").trim(),
    updated_date: new Date().toISOString(),
  };
}

function validateSlot(slot) {
  if (!slot.subject_id || !slot.subject_name) {
    throw new Error("Select a subject before saving the timetable slot.");
  }

  if (!TIMETABLE_DAYS.includes(slot.day_of_week)) {
    throw new Error("Choose a valid weekday for the timetable slot.");
  }

  if (!slot.start_time || !slot.end_time) {
    throw new Error("Choose both start and end times.");
  }

  if (timeToMinutes(slot.end_time) <= timeToMinutes(slot.start_time)) {
    throw new Error("End time must be after start time.");
  }
}

function overlaps(left, right) {
  if (left.day_of_week !== right.day_of_week) return false;

  const leftStart = timeToMinutes(left.start_time);
  const leftEnd = timeToMinutes(left.end_time);
  const rightStart = timeToMinutes(right.start_time);
  const rightEnd = timeToMinutes(right.end_time);

  return leftStart < rightEnd && rightStart < leftEnd;
}

function describeSlot(slot) {
  const classLabel = [slot.class_name, slot.section_name].filter(Boolean).join(" / ");
  return `${slot.subject_name || "Class"} on ${slot.day_of_week} ${slot.start_time}-${slot.end_time}${classLabel ? ` for ${classLabel}` : ""}`;
}

export function detectTimetableClashes(candidate, slots = [], options = {}) {
  const ignoreId = normalizeId(options.ignoreId);
  const sanitizedCandidate = sanitizeSlotPayload(candidate);

  return slots
    .filter((slot) => normalizeId(slot.id) !== ignoreId)
    .filter((slot) => overlaps(sanitizeSlotPayload(slot), sanitizedCandidate))
    .flatMap((slot) => {
      const sanitizedSlot = sanitizeSlotPayload(slot);
      const clashes = [];

      if (
        sanitizedCandidate.teacher_email &&
        sanitizedSlot.teacher_email &&
        sanitizedCandidate.teacher_email === sanitizedSlot.teacher_email
      ) {
        clashes.push({
          type: "teacher",
          message: `Teacher clash with ${describeSlot(sanitizedSlot)}`,
          slot: sanitizedSlot,
        });
      }

      if (
        sanitizedCandidate.class_name &&
        sanitizedSlot.class_name &&
        lower(sanitizedCandidate.class_name) === lower(sanitizedSlot.class_name) &&
        lower(sanitizedCandidate.section_name || "general") === lower(sanitizedSlot.section_name || "general")
      ) {
        clashes.push({
          type: "class",
          message: `Class clash with ${describeSlot(sanitizedSlot)}`,
          slot: sanitizedSlot,
        });
      }

      if (sanitizedCandidate.room && sanitizedSlot.room && lower(sanitizedCandidate.room) === lower(sanitizedSlot.room)) {
        clashes.push({
          type: "room",
          message: `Room clash with ${describeSlot(sanitizedSlot)}`,
          slot: sanitizedSlot,
        });
      }

      return clashes;
    });
}

export function listTimetableClashes(slots = []) {
  const clashes = [];

  slots.forEach((slot, index) => {
    const rest = slots.slice(index + 1);
    const detected = detectTimetableClashes(slot, rest);

    detected.forEach((entry) => {
      clashes.push({
        key: `${entry.type}-${normalizeId(slot.id)}-${normalizeId(entry.slot?.id)}`,
        type: entry.type,
        message: entry.message,
        left: sanitizeSlotPayload(slot),
        right: entry.slot,
      });
    });
  });

  return clashes;
}

export async function listTimetableSlots() {
  return readSlots().sort((left, right) => {
    const dayIndex = TIMETABLE_DAYS.indexOf(left.day_of_week) - TIMETABLE_DAYS.indexOf(right.day_of_week);
    if (dayIndex !== 0) return dayIndex;
    return timeToMinutes(left.start_time) - timeToMinutes(right.start_time);
  });
}

export async function createTimetableSlot(payload) {
  const slot = {
    ...sanitizeSlotPayload(payload),
    id: payload?.id || makeId(),
    created_date: payload?.created_date || new Date().toISOString(),
  };

  validateSlot(slot);

  const slots = readSlots();
  const clashes = detectTimetableClashes(slot, slots);
  if (clashes.length > 0) {
    throw new Error(clashes[0].message);
  }

  writeSlots([...slots, slot]);
  return slot;
}

export async function updateTimetableSlot(id, payload) {
  const slots = readSlots();
  const existing = slots.find((slot) => normalizeId(slot.id) === normalizeId(id));

  if (!existing) {
    throw new Error("Timetable slot not found.");
  }

  const nextSlot = {
    ...existing,
    ...sanitizeSlotPayload({ ...existing, ...payload, id }),
  };

  validateSlot(nextSlot);

  const clashes = detectTimetableClashes(nextSlot, slots, { ignoreId: id });
  if (clashes.length > 0) {
    throw new Error(clashes[0].message);
  }

  const nextSlots = slots.map((slot) => (normalizeId(slot.id) === normalizeId(id) ? nextSlot : slot));
  writeSlots(nextSlots);
  return nextSlot;
}

export async function deleteTimetableSlot(id) {
  const slots = readSlots();
  const nextSlots = slots.filter((slot) => normalizeId(slot.id) !== normalizeId(id));
  writeSlots(nextSlots);
  return { id };
}

function getStudentEnrollmentSubjectIds(enrollments = [], matchEmail = "", matchId = "") {
  const email = lower(matchEmail);
  const id = normalizeId(matchId);

  return new Set(
    enrollments
      .filter((enrollment) => {
        if (String(enrollment.status || "").toLowerCase() === "dropped") {
          return false;
        }

        const enrollmentEmail = lower(enrollment.student_email || enrollment.studentEmail || enrollment.created_by);
        const enrollmentId = normalizeId(enrollment.student_id || enrollment.studentId || enrollment.created_by_id);

        return (email && enrollmentEmail === email) || (id && enrollmentId === id);
      })
      .map((enrollment) => normalizeId(enrollment.subject_id))
      .filter(Boolean)
  );
}

function getParentLinkedChild(user = {}) {
  return {
    childEmail: String(user.child_email || user.childEmail || user.student_email || user.studentEmail || "").trim().toLowerCase(),
    childId: normalizeId(user.child_id || user.childId || ""),
  };
}

export function filterTimetableSlotsForRole({ slots = [], role, user, subjects = [], enrollments = [] }) {
  const normalizedRole = normalizeRole(role || user?.role);

  if (normalizedRole === "admin") {
    return slots;
  }

  if (normalizedRole === "teacher") {
    const teacherEmail = lower(user?.email);
    const teacherAlias = emailLocalPart(user?.email);
    const teacherName = lower(user?.full_name);
    const allowedSubjectIds = new Set(
      subjects
        .filter((subject) => {
          const subjectTeacherEmail = lower(subject.teacher_email);
          const subjectTeacherAlias = emailLocalPart(subject.teacher_email);
          const subjectTeacherName = lower(subject.teacher);
          const createdBy = lower(subject.created_by);

          return Boolean(
            (teacherEmail && subjectTeacherEmail === teacherEmail) ||
              (teacherAlias && subjectTeacherAlias === teacherAlias) ||
              (teacherName && subjectTeacherName === teacherName) ||
              (teacherEmail && createdBy === teacherEmail)
          );
        })
        .map((subject) => normalizeId(subject.id))
    );

    return slots.filter((slot) => allowedSubjectIds.has(normalizeId(slot.subject_id)));
  }

  if (normalizedRole === "parent") {
    const { childEmail, childId } = getParentLinkedChild(user);
    const subjectIds = getStudentEnrollmentSubjectIds(enrollments, childEmail, childId);
    return slots.filter((slot) => subjectIds.has(normalizeId(slot.subject_id)));
  }

  const studentSubjectIds = getStudentEnrollmentSubjectIds(enrollments, user?.email, user?.id);
  return slots.filter((slot) => studentSubjectIds.has(normalizeId(slot.subject_id)));
}

export function groupTimetableByDay(slots = []) {
  return TIMETABLE_DAYS.map((day) => ({
    day,
    slots: slots
      .filter((slot) => slot.day_of_week === day)
      .sort((left, right) => timeToMinutes(left.start_time) - timeToMinutes(right.start_time)),
  }));
}

export function formatTimetableRange(slot) {
  return `${slot.start_time} - ${slot.end_time}`;
}
