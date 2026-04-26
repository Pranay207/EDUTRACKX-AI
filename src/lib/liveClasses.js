import { normalizeId, normalizeRole } from "@/lib/portalData";
import { createPageUrl } from "@/utils";

export const LIVE_CLASS_REMINDER_MINUTES = 15;
export const LIVE_CLASS_LATE_THRESHOLD_MINUTES = 10;

function lower(value) {
  return String(value || "").trim().toLowerCase();
}

function emailLocalPart(value) {
  const normalized = lower(value);
  if (!normalized.includes("@")) {
    return normalized;
  }
  return normalized.split("@")[0];
}

function toNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function isActiveEnrollment(enrollment = {}) {
  return String(enrollment.status || "").toLowerCase() !== "dropped";
}

function collectIdentifiers(values = []) {
  return new Set(values.map((value) => lower(value)).filter(Boolean));
}

function enrollmentMatchesIdentifiers(enrollment = {}, identifiers = new Set()) {
  if (!identifiers.size) {
    return false;
  }

  const enrollmentIdentifiers = [
    enrollment.student_email,
    enrollment.studentEmail,
    enrollment.created_by,
    enrollment.student_id,
    enrollment.studentId,
    enrollment.created_by_id,
    enrollment.roll_number,
    enrollment.rollNumber,
  ]
    .map((value) => lower(value))
    .filter(Boolean);

  return enrollmentIdentifiers.some((identifier) => identifiers.has(identifier));
}

function sameClassSection(left = {}, right = {}) {
  const leftClassName = lower(left.class_name || left.className);
  const leftSectionName = lower(left.section_name || left.sectionName);
  const rightClassName = lower(right.class_name || right.className);
  const rightSectionName = lower(right.section_name || right.sectionName);

  if (!leftClassName && !leftSectionName) {
    return false;
  }

  if (!rightClassName && !rightSectionName) {
    return false;
  }

  const classMatches = !leftClassName || !rightClassName || leftClassName === rightClassName;
  const sectionMatches = !leftSectionName || !rightSectionName || leftSectionName === rightSectionName;
  const hasSharedField = (leftClassName && rightClassName) || (leftSectionName && rightSectionName);

  return classMatches && sectionMatches && Boolean(hasSharedField);
}

function getStudentEnrollments(enrollments = [], identifiers = []) {
  const identifierSet = collectIdentifiers(Array.isArray(identifiers) ? identifiers : [identifiers]);

  return enrollments.filter((enrollment) => {
    if (!isActiveEnrollment(enrollment)) {
      return false;
    }

    return enrollmentMatchesIdentifiers(enrollment, identifierSet);
  });
}

function enrollmentMatchesLiveClass(enrollment = {}, liveClass = {}) {
  const subjectId = normalizeId(liveClass.subject_id);
  if (subjectId && normalizeId(enrollment.subject_id) === subjectId) {
    return true;
  }

  return sameClassSection(enrollment, liveClass);
}

export function getLiveClassStartDate(liveClass = {}) {
  const dateValue = String(liveClass.scheduled_date || "").trim();
  const timeValue = String(liveClass.scheduled_time || "00:00").trim();
  const date = new Date(`${dateValue}T${timeValue}`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function getLiveClassEndDate(liveClass = {}) {
  const start = getLiveClassStartDate(liveClass);
  if (!start) return null;
  return new Date(start.getTime() + toNumber(liveClass.duration_minutes, 0) * 60 * 1000);
}

export function getMinutesUntilLiveClass(liveClass = {}, now = new Date()) {
  const start = getLiveClassStartDate(liveClass);
  if (!start) return null;
  return Math.round((start.getTime() - now.getTime()) / (60 * 1000));
}

export function getLiveClassRuntimeStatus(liveClass = {}, now = new Date()) {
  const savedStatus = String(liveClass.status || "scheduled").toLowerCase();
  if (savedStatus === "completed") {
    return "completed";
  }

  const start = getLiveClassStartDate(liveClass);
  const end = getLiveClassEndDate(liveClass);
  if (!start || !end) {
    return savedStatus;
  }

  if (now < start) {
    return "scheduled";
  }

  if (now >= start && now <= end) {
    return savedStatus === "completed" ? "completed" : "live";
  }

  return savedStatus === "completed" ? "completed" : "ended";
}

export function getLiveClassCountdownLabel(liveClass = {}, now = new Date()) {
  const minutesUntil = getMinutesUntilLiveClass(liveClass, now);
  if (minutesUntil === null) {
    return "Time unavailable";
  }

  if (minutesUntil <= 0) {
    const runtimeStatus = getLiveClassRuntimeStatus(liveClass, now);
    if (runtimeStatus === "live") {
      return "Live now";
    }
    if (runtimeStatus === "completed" || runtimeStatus === "ended") {
      return "Class ended";
    }
    return "Starting now";
  }

  if (minutesUntil < 60) {
    return `Starts in ${minutesUntil} min`;
  }

  const hours = Math.floor(minutesUntil / 60);
  const minutes = minutesUntil % 60;
  return `Starts in ${hours}h${minutes ? ` ${minutes}m` : ""}`;
}

export function formatLiveClassDateTime(liveClass = {}, locale = undefined) {
  const start = getLiveClassStartDate(liveClass);
  if (!start) {
    return "Time unavailable";
  }

  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(start);
}

export function isJoinWindowOpen(liveClass = {}, now = new Date()) {
  const start = getLiveClassStartDate(liveClass);
  const end = getLiveClassEndDate(liveClass);
  if (!start || !end) return false;

  const joinOpensAt = new Date(start.getTime() - LIVE_CLASS_REMINDER_MINUTES * 60 * 1000);
  return now >= joinOpensAt && now <= end;
}

export function resolveJoinStatus(liveClass = {}, joinedAt = new Date()) {
  const start = getLiveClassStartDate(liveClass);
  if (!start) return "present";
  const threshold = new Date(start.getTime() + LIVE_CLASS_LATE_THRESHOLD_MINUTES * 60 * 1000);
  return joinedAt > threshold ? "late" : "present";
}

function getParentLinkedChild(user = {}) {
  return {
    childEmail: String(user.child_email || user.childEmail || user.student_email || user.studentEmail || "").trim().toLowerCase(),
    childId: normalizeId(user.child_id || user.childId || ""),
    childRollNumber: normalizeId(user.child_roll_number || user.childRollNumber || ""),
  };
}

export function filterLiveClassesForRole({ liveClasses = [], role, user, subjects = [], enrollments = [] }) {
  const normalizedRole = normalizeRole(role || user?.role);

  if (normalizedRole === "admin") {
    return liveClasses;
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

    return liveClasses.filter((liveClass) => allowedSubjectIds.has(normalizeId(liveClass.subject_id)));
  }

  if (normalizedRole === "parent") {
    const { childEmail, childId, childRollNumber } = getParentLinkedChild(user);
    const studentEnrollments = getStudentEnrollments(enrollments, [childEmail, childId, childRollNumber]);
    return liveClasses.filter((liveClass) =>
      studentEnrollments.some((enrollment) => enrollmentMatchesLiveClass(enrollment, liveClass))
    );
  }

  const studentEnrollments = getStudentEnrollments(enrollments, [
    user?.email,
    user?.id,
    user?.student_email,
    user?.student_id,
    user?.roll_number,
    user?.rollNumber,
  ]);
  return liveClasses.filter((liveClass) =>
    studentEnrollments.some((enrollment) => enrollmentMatchesLiveClass(enrollment, liveClass))
  );
}

export function getEnrolledStudentsForLiveClass(liveClass = {}, enrollments = []) {
  const roster = new Map();

  enrollments
    .filter((enrollment) => isActiveEnrollment(enrollment) && enrollmentMatchesLiveClass(enrollment, liveClass))
    .forEach((enrollment, index) => {
      const studentEmail = String(enrollment.student_email || enrollment.studentEmail || enrollment.created_by || "")
        .trim()
        .toLowerCase();
      const studentId = normalizeId(enrollment.student_id || enrollment.studentId || enrollment.created_by_id || enrollment.id || "");
      const studentRollNumber = normalizeId(enrollment.roll_number || enrollment.rollNumber || "");
      const rosterKey = studentEmail || studentId || studentRollNumber || `student-${index}`;

      if (!rosterKey || roster.has(rosterKey)) {
        return;
      }

      roster.set(rosterKey, {
        key: studentId || studentRollNumber || rosterKey,
        email: studentEmail,
        name: String(
          enrollment.student_name ||
            enrollment.studentName ||
            enrollment.full_name ||
            enrollment.student_email ||
            enrollment.studentEmail ||
            `Student ${index + 1}`
        ).trim(),
        rollNumber: String(enrollment.roll_number || enrollment.rollNumber || "").trim(),
        parentEmail: String(enrollment.parent_email || enrollment.parentEmail || "").trim().toLowerCase(),
      });
    });

  return [...roster.values()];
}

export function findClassAttendanceEntry(entries = [], liveClassId, student = {}) {
  return entries.find((entry) => {
    if (normalizeId(entry.class_id) !== normalizeId(liveClassId)) {
      return false;
    }

    const entryEmail = lower(entry.student_email || entry.studentEmail);
    const entryId = normalizeId(entry.student_id || entry.studentId);
    const studentEmail = lower(student.email);
    const studentKey = normalizeId(student.key);
    const studentRollNumber = normalizeId(student.rollNumber || student.roll_number);
    return (
      (entryEmail && entryEmail === studentEmail) ||
      (entryId && (entryId === studentKey || entryId === studentRollNumber))
    );
  }) || null;
}

export function summarizeLiveClass({ liveClass, enrollments = [], classAttendance = [] }) {
  const roster = getEnrolledStudentsForLiveClass(liveClass, enrollments);
  const entries = classAttendance.filter((entry) => normalizeId(entry.class_id) === normalizeId(liveClass?.id));

  const summary = roster.reduce(
    (accumulator, student) => {
      const entry = findClassAttendanceEntry(entries, liveClass?.id, student);
      const status = String(entry?.status || "absent").toLowerCase();
      accumulator.total += 1;

      if (entry?.joined_at) {
        accumulator.joined += 1;
      }
      if (status === "present") accumulator.present += 1;
      if (status === "late") accumulator.late += 1;
      if (status === "absent") accumulator.absent += 1;

      return accumulator;
    },
    { total: 0, joined: 0, present: 0, late: 0, absent: 0 }
  );

  return {
    ...summary,
    attended: summary.present + summary.late,
    attendanceRate: summary.total ? ((summary.present + summary.late) / summary.total) * 100 : 0,
  };
}

export function getUpcomingLiveClass(liveClasses = [], now = new Date()) {
  return [...liveClasses]
    .filter((liveClass) => {
      const start = getLiveClassStartDate(liveClass);
      return start && start >= now && getLiveClassRuntimeStatus(liveClass, now) !== "completed";
    })
    .sort((left, right) => getLiveClassStartDate(left)?.getTime() - getLiveClassStartDate(right)?.getTime())[0] || null;
}

export function sortLiveClassesByStart(liveClasses = []) {
  return [...liveClasses].sort((left, right) => {
    const leftStart = getLiveClassStartDate(left)?.getTime() || 0;
    const rightStart = getLiveClassStartDate(right)?.getTime() || 0;
    return leftStart - rightStart;
  });
}

export function isReminderDue(liveClass = {}, now = new Date()) {
  if (liveClass.reminder_sent_at) {
    return false;
  }

  const minutesUntil = getMinutesUntilLiveClass(liveClass, now);
  return minutesUntil !== null && minutesUntil > 0 && minutesUntil <= LIVE_CLASS_REMINDER_MINUTES;
}

export function hasRecording(liveClass = {}) {
  return Boolean(String(liveClass.recording_url || "").trim());
}

export function buildVirtualClassroomUrl(liveClass = {}) {
  const classId = String(liveClass?.id || "").trim();
  if (!classId) {
    return createPageUrl("VirtualClassroom");
  }

  const query = new URLSearchParams({ class_id: classId });
  return `${createPageUrl("VirtualClassroom")}?${query.toString()}`;
}

export function findLiveClassById(liveClasses = [], liveClassId = "") {
  const targetId = normalizeId(liveClassId);
  if (!targetId) {
    return null;
  }

  return liveClasses.find((liveClass) => normalizeId(liveClass.id) === targetId) || null;
}
