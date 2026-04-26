function lower(value) {
  return String(value || "").trim().toLowerCase();
}

function unique(values = []) {
  return [...new Set(values.filter(Boolean))];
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

export function getNotificationStorageKey(email) {
  return `edutrackx_notification_reads_${lower(email || "guest-user")}`;
}

export function readNotificationReads(email) {
  if (typeof window === "undefined") return [];

  try {
    return JSON.parse(window.localStorage.getItem(getNotificationStorageKey(email)) || "[]");
  } catch {
    return [];
  }
}

export function writeNotificationReads(email, ids = []) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(getNotificationStorageKey(email), JSON.stringify(unique(ids)));
}

export function markNotificationRead(email, notificationId) {
  const current = readNotificationReads(email);
  writeNotificationReads(email, [...current, notificationId]);
}

export function buildNotificationContext({ user, enrollments = [], subjects = [] }) {
  const role = String(user?.role || "student").toLowerCase();
  const normalizedRole = role === "user" ? "student" : role;
  const email = lower(user?.email);
  const rollNumber = lower(user?.roll_number || user?.rollNumber);
  const childEmail = lower(user?.child_email || user?.childEmail || user?.student_email || user?.studentEmail);
  const childRollNumber = lower(user?.child_roll_number || user?.childRollNumber);

  const studentIdentifiers = collectIdentifiers([email, rollNumber]);
  const parentIdentifiers = collectIdentifiers([childEmail, childRollNumber]);

  const relevantEnrollments =
    normalizedRole === "parent"
      ? enrollments.filter(
          (enrollment) =>
            String(enrollment.status || "").toLowerCase() !== "dropped" &&
            enrollmentMatchesIdentifiers(enrollment, parentIdentifiers)
        )
      : enrollments.filter(
          (enrollment) =>
            String(enrollment.status || "").toLowerCase() !== "dropped" &&
            enrollmentMatchesIdentifiers(enrollment, studentIdentifiers)
        );

  const subjectMap = new Map(subjects.map((subject) => [String(subject.id), subject]));
  const classNames = unique(
    relevantEnrollments.map((enrollment) => enrollment.class_name || enrollment.className).concat(
      relevantEnrollments.map((enrollment) => subjectMap.get(String(enrollment.subject_id))?.class_name)
    )
  );
  const sectionNames = unique(
    relevantEnrollments.map((enrollment) => enrollment.section_name || enrollment.sectionName).concat(
      relevantEnrollments.map((enrollment) => subjectMap.get(String(enrollment.subject_id))?.section_name)
    )
  );

  return {
    role: normalizedRole,
    email,
    childEmail,
    classNames,
    sectionNames,
  };
}

function matchesClassSection(notification, context) {
  const notificationClass = String(notification.class_name || "").trim();
  const notificationSection = String(notification.section_name || "").trim();

  const classMatch = !notificationClass || context.classNames.includes(notificationClass);
  const sectionMatch = !notificationSection || context.sectionNames.includes(notificationSection);

  return classMatch && sectionMatch;
}

export function canUserSeeNotification(notification = {}, context) {
  const audience = String(notification.audience || "all").toLowerCase();
  const targetEmail = lower(notification.target_email);
  const role = context?.role || "student";

  if (targetEmail) {
    return targetEmail === context.email || targetEmail === context.childEmail;
  }

  if (audience === "all") return true;
  if (audience === "teachers") return role === "teacher" || role === "admin";
  if (audience === "students") return role === "student" && matchesClassSection(notification, context);
  if (audience === "parents") return role === "parent" && matchesClassSection(notification, context);
  if (audience === "admins") return role === "admin";
  if (audience === "class_section") {
    return (role === "student" || role === "parent") && matchesClassSection(notification, context);
  }

  return false;
}

export function getVisibleNotifications({ notifications = [], user, enrollments = [], subjects = [] }) {
  const context = buildNotificationContext({ user, enrollments, subjects });
  return notifications.filter((notification) => {
    const status = String(notification.status || "published").toLowerCase();
    if (status === "archived") {
      return false;
    }
    return canUserSeeNotification(notification, context);
  });
}

export function resolveParentEmailForStudent(student = {}, enrollments = []) {
  const studentEmail = lower(student.studentEmail || student.email);
  const studentId = lower(student.studentKey || student.student_id || student.studentId);

  const match = enrollments.find((enrollment) => {
    const enrollmentEmail = lower(enrollment.student_email || enrollment.studentEmail || enrollment.created_by);
    const enrollmentId = lower(enrollment.student_id || enrollment.studentId || enrollment.created_by_id);

    return (
      String(enrollment.status || "").toLowerCase() !== "dropped" &&
      ((studentEmail && enrollmentEmail === studentEmail) || (studentId && enrollmentId === studentId))
    );
  });

  return String(match?.parent_email || match?.parentEmail || "").trim();
}

export function buildAttendanceAlertMessage({ studentName, subjectName, date }) {
  const resolvedStudent = studentName || "Your child";
  const resolvedSubject = subjectName || "class";
  const resolvedDate = date || "today";

  return `${resolvedStudent} was marked absent for ${resolvedSubject} on ${resolvedDate}. Please review the attendance record in EduTrackX and contact the school if this needs correction.`;
}
