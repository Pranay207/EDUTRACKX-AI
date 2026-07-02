import { useQuery } from "@tanstack/react-query";
import { entities } from "@/api";

export function normalizeId(value) {
  return value === null || value === undefined ? "" : String(value);
}

export function normalizeRole(role) {
  const value = String(role || "").toLowerCase();
  if (value === "student" || value === "user" || !value) {
    return "student";
  }
  return value;
}

export function toNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function calculateMarkPercentage(mark) {
  const maxMarks = toNumber(mark?.max_marks);
  if (!maxMarks) return 0;
  return (toNumber(mark?.marks_obtained) / maxMarks) * 100;
}

export function calculateAveragePercentage(marks = []) {
  if (!marks.length) return null;

  const weightedScore = marks.reduce((sum, mark) => {
    const weight = toNumber(mark.weightage, 0);
    return sum + calculateMarkPercentage(mark) * weight;
  }, 0);

  const totalWeight = marks.reduce((sum, mark) => sum + toNumber(mark.weightage, 0), 0);
  if (totalWeight > 0) {
    return weightedScore / totalWeight;
  }

  return marks.reduce((sum, mark) => sum + calculateMarkPercentage(mark), 0) / marks.length;
}

export function calculateAttendancePercentage(records = []) {
  if (!records.length) return null;
  const presentCount = records.filter(
    (record) => record.status === "present" || record.status === "late" || record.status === "excused"
  ).length;
  return (presentCount / records.length) * 100;
}

export function calculateAttendanceCounts(records = []) {
  return records.reduce(
    (summary, record) => {
      const status = String(record?.status || "").toLowerCase();
      summary.total += 1;

      if (status === "present") summary.present += 1;
      if (status === "absent") summary.absent += 1;
      if (status === "late") summary.late += 1;
      if (status === "excused") summary.excused += 1;

      return summary;
    },
    { total: 0, present: 0, absent: 0, late: 0, excused: 0 }
  );
}

export function getLetterGrade(percentage) {
  if (percentage === null || percentage === undefined) return "N/A";
  if (percentage >= 90) return "A";
  if (percentage >= 80) return "B";
  if (percentage >= 70) return "C";
  if (percentage >= 60) return "D";
  return "F";
}

export function getGradePoint(percentage) {
  if (percentage === null || percentage === undefined) return null;
  if (percentage >= 90) return 10;
  if (percentage >= 80) return 9;
  if (percentage >= 70) return 8;
  if (percentage >= 60) return 7;
  if (percentage >= 55) return 6;
  if (percentage >= 50) return 5;
  if (percentage >= 45) return 4;
  return 0;
}

export function getRiskStatus(attendancePercentage, averageMarks) {
  const attendanceValue = attendancePercentage ?? 100;
  const marksValue = averageMarks ?? 100;

  if (attendanceValue < 60 || marksValue < 40) {
    return "Critical";
  }

  if (attendanceValue < 75 || marksValue < 50) {
    return "At Risk";
  }

  return "On Track";
}

function lower(value) {
  return String(value || "").trim().toLowerCase();
}

export function normalizeStudentIdentity(value) {
  return lower(value);
}

function emailLocalPart(value) {
  const normalized = lower(value);
  if (!normalized.includes("@")) {
    return normalized;
  }
  return normalized.split("@")[0];
}

export function filterTeacherSubjects(subjects = [], user) {
  if (normalizeRole(user?.role) === "admin") {
    return subjects;
  }

  const email = lower(user?.email);
  const fullName = lower(user?.full_name);
  const emailAlias = emailLocalPart(user?.email);

  return subjects.filter((subject) => {
    const teacherEmail = lower(subject.teacher_email);
    const teacherAlias = emailLocalPart(subject.teacher_email);
    const createdBy = lower(subject.created_by);
    const teacherName = lower(subject.teacher);

    return Boolean(
      (teacherEmail && teacherEmail === email) ||
      (teacherAlias && emailAlias && teacherAlias === emailAlias) ||
      (createdBy && createdBy === email) ||
      (teacherName && fullName && teacherName === fullName)
    );
  });
}

function getStudentIdentity(record = {}, fallbackIndex = 0) {
  const email =
    record.student_email ||
    record.studentEmail ||
    record.created_by ||
    record.email ||
    "";

  const identifier =
    record.student_id ||
    record.studentId ||
    record.created_by_id ||
    record.id ||
    email ||
    `student-${fallbackIndex}`;

  const displayName =
    record.student_name ||
    record.studentName ||
    record.full_name ||
    (email ? email.split("@")[0] : `Student ${fallbackIndex + 1}`);

  return {
    key: normalizeId(identifier),
    email,
    name: displayName,
    className: record.class_name || record.className || record.year || "",
    sectionName: record.section_name || record.sectionName || "",
    rollNumber: record.roll_number || record.rollNumber || record.student_id || record.studentId || "",
  };
}

function hasStudentScopedData(records = [], subjectId) {
  return records.some(
    (record) =>
      normalizeId(record.subject_id) === normalizeId(subjectId) &&
      Boolean(record.student_email || record.studentEmail || record.student_id || record.studentId)
  );
}

function filterEmailScopedRecords(records = [], subjectId, studentEmail) {
  const scopedRecords = records.filter(
    (record) => normalizeId(record.subject_id) === normalizeId(subjectId)
  );

  if (!scopedRecords.length) {
    return [];
  }

  const hasEmailScopedData = scopedRecords.some((record) =>
    Boolean(record.student_email || record.studentEmail || record.created_by)
  );

  if (!hasEmailScopedData) {
    return scopedRecords;
  }

  return scopedRecords.filter(
    (record) => lower(record.student_email || record.studentEmail || record.created_by) === lower(studentEmail)
  );
}

function filterStudentScopedRecords(records = [], subjectId, studentEmail, studentKey) {
  const scopedRecords = records.filter(
    (record) => normalizeId(record.subject_id) === normalizeId(subjectId)
  );

  if (!scopedRecords.length) {
    return [];
  }

  if (!hasStudentScopedData(scopedRecords, subjectId)) {
    return scopedRecords;
  }

  return scopedRecords.filter((record) => {
    const recordEmail = lower(record.student_email || record.studentEmail || record.created_by);
    const recordKey = normalizeId(record.student_id || record.studentId || record.created_by_id);

    return (recordEmail && recordEmail === lower(studentEmail)) || (recordKey && recordKey === normalizeId(studentKey));
  });
}

export function buildTeacherStudentRows({
  subjects = [],
  teacherSubjects = [],
  enrollments = [],
  marks = [],
  attendance = [],
}) {
  const subjectMap = new Map(subjects.map((subject) => [normalizeId(subject.id), subject]));
  const teacherSubjectIds = new Set(teacherSubjects.map((subject) => normalizeId(subject.id)));

  return enrollments
    .filter(
      (enrollment) =>
        teacherSubjectIds.has(normalizeId(enrollment.subject_id)) && enrollment.status !== "dropped"
    )
    .map((enrollment, index) => {
      const subject = subjectMap.get(normalizeId(enrollment.subject_id));
      const student = getStudentIdentity(enrollment, index);
      const studentMarks = filterStudentScopedRecords(marks, enrollment.subject_id, student.email, student.key);
      const studentAttendance = filterStudentScopedRecords(
        attendance,
        enrollment.subject_id,
        student.email,
        student.key
      );
      const averageMarks = calculateAveragePercentage(studentMarks);
      const attendancePercentage = calculateAttendancePercentage(studentAttendance);

      return {
        enrollment,
        subject,
        studentKey: student.key,
        studentName: student.name,
        studentEmail: student.email,
        className: student.className,
        sectionName: student.sectionName,
        rollNumber: student.rollNumber,
        averageMarks,
        attendancePercentage,
        markCount: studentMarks.length,
        attendanceCount: studentAttendance.length,
        status: getRiskStatus(attendancePercentage, averageMarks),
        marks: studentMarks,
        attendance: studentAttendance,
      };
    });
}

export function buildTeacherStudentDirectory({
  subjects = [],
  teacherSubjects = [],
  enrollments = [],
  marks = [],
  attendance = [],
}) {
  const rows = buildTeacherStudentRows({
    subjects,
    teacherSubjects,
    enrollments,
    marks,
    attendance,
  });

  const grouped = new Map();

  rows.forEach((row) => {
    const key = row.studentEmail || row.studentKey;
    const current = grouped.get(key) || {
      studentKey: row.studentKey,
      studentName: row.studentName,
      studentEmail: row.studentEmail,
      className: row.className,
      sectionName: row.sectionName,
      rollNumber: row.rollNumber,
      subjects: [],
      totalAttendanceRecords: 0,
      totalMarkRecords: 0,
      attendanceValues: [],
      markValues: [],
    };

    current.subjects.push(row);
    current.totalAttendanceRecords += row.attendanceCount;
    current.totalMarkRecords += row.markCount;
    if (row.attendancePercentage !== null && row.attendancePercentage !== undefined) {
      current.attendanceValues.push(row.attendancePercentage);
    }
    if (row.averageMarks !== null && row.averageMarks !== undefined) {
      current.markValues.push(row.averageMarks);
    }

    grouped.set(key, current);
  });

  return [...grouped.values()].map((student) => {
    const overallAttendance = student.attendanceValues.length
      ? student.attendanceValues.reduce((sum, value) => sum + value, 0) / student.attendanceValues.length
      : null;
    const overallAverage = student.markValues.length
      ? student.markValues.reduce((sum, value) => sum + value, 0) / student.markValues.length
      : null;

    return {
      ...student,
      overallAttendance,
      overallAverage,
      status: getRiskStatus(overallAttendance, overallAverage),
    };
  });
}

export function getStudentScopedMarks(marks = [], subjectId, studentEmail) {
  return filterEmailScopedRecords(marks, subjectId, studentEmail);
}

export function getStudentScopedAttendance(attendance = [], subjectId, studentEmail) {
  return filterEmailScopedRecords(attendance, subjectId, studentEmail);
}

export function attendanceBelongsToStudent(record = {}, student = {}) {
  const recordEmail = normalizeStudentIdentity(record.student_email || record.studentEmail || record.created_by);
  const recordKey = normalizeId(record.student_id || record.studentId || record.created_by_id);
  const studentEmail = normalizeStudentIdentity(student.studentEmail || student.email);
  const studentKey = normalizeId(student.studentKey || student.key || student.student_id || student.studentId);

  return Boolean((recordEmail && studentEmail && recordEmail === studentEmail) || (recordKey && studentKey && recordKey === studentKey));
}

export function getTodayAttendanceSummary(attendance = [], teacherSubjectIds = []) {
  const today = new Date().toISOString().split("T")[0];
  const subjectIdSet = new Set(teacherSubjectIds.map(normalizeId));
  const todayRecords = attendance.filter(
    (record) =>
      normalizeId(record.date).startsWith(today) &&
      subjectIdSet.has(normalizeId(record.subject_id))
  );

  return {
    total: todayRecords.length,
    present: todayRecords.filter((record) => record.status === "present").length,
    absent: todayRecords.filter((record) => record.status === "absent").length,
    late: todayRecords.filter((record) => record.status === "late").length,
    excused: todayRecords.filter((record) => record.status === "excused").length,
    records: todayRecords,
  };
}

export function buildClassSectionOverview({ subjects = [], enrollments = [] }) {
  const buckets = new Map();

  const ensureBucket = (className, sectionName) => {
    const normalizedClass = String(className || "Unassigned").trim() || "Unassigned";
    const normalizedSection = String(sectionName || "General").trim() || "General";
    const key = `${normalizedClass}__${normalizedSection}`;

    if (!buckets.has(key)) {
      buckets.set(key, {
        key,
        className: normalizedClass,
        sectionName: normalizedSection,
        subjectIds: new Set(),
        studentKeys: new Set(),
      });
    }

    return buckets.get(key);
  };

  subjects.forEach((subject) => {
    const bucket = ensureBucket(subject.class_name, subject.section_name);
    bucket.subjectIds.add(normalizeId(subject.id));
  });

  enrollments
    .filter((enrollment) => enrollment.status !== "dropped")
    .forEach((enrollment) => {
      const bucket = ensureBucket(enrollment.class_name, enrollment.section_name);
      bucket.subjectIds.add(normalizeId(enrollment.subject_id));
      bucket.studentKeys.add(
        String(
          enrollment.student_email ||
            enrollment.studentEmail ||
            enrollment.student_id ||
            enrollment.studentId ||
            enrollment.id
        )
      );
    });

  return [...buckets.values()]
    .map((bucket) => ({
      key: bucket.key,
      className: bucket.className,
      sectionName: bucket.sectionName,
      subjects: bucket.subjectIds.size,
      students: bucket.studentKeys.size,
    }))
    .sort((left, right) =>
      `${left.className}-${left.sectionName}`.localeCompare(`${right.className}-${right.sectionName}`)
    );
}

export function buildClassAverageBySubject(teacherSubjects = [], marks = []) {
  return teacherSubjects.map((subject) => {
    const subjectMarks = marks.filter((mark) => normalizeId(mark.subject_id) === normalizeId(subject.id));
    return {
      subjectId: subject.id,
      name: subject.name,
      average: calculateAveragePercentage(subjectMarks) ?? 0,
      assessments: subjectMarks.length,
    };
  });
}

export function buildPerformanceDistribution(marks = []) {
  const bins = { A: 0, B: 0, C: 0, D: 0, F: 0 };

  marks.forEach((mark) => {
    const grade = getLetterGrade(calculateMarkPercentage(mark));
    if (bins[grade] !== undefined) {
      bins[grade] += 1;
    }
  });

  return Object.entries(bins).map(([grade, count]) => ({ grade, count }));
}

export function getDefaultPageForRole(role) {
  if (role === "teacher") return "/teacherdashboard";
  if (role === "parent") return "/parentdashboard";
  return "/dashboard";
}

function getParentLinkedChild(user) {
  const childEmail =
    user?.child_email ||
    user?.childEmail ||
    user?.student_email ||
    user?.studentEmail ||
    "";

  const childName = user?.child_name || user?.childName || "";
  const childRollNumber = user?.child_roll_number || user?.childRollNumber || "";

  return { childEmail, childName, childRollNumber };
}

export function buildParentChildSnapshot({
  user,
  subjects = [],
  enrollments = [],
  marks = [],
  attendance = [],
  assignments = [],
  studySessions = [],
  interventions = [],
  terms = [],
}) {
  const { childEmail, childName, childRollNumber } = getParentLinkedChild(user);
  if (!childEmail && !childRollNumber) {
    return {
      linked: false,
      childEmail: "",
      childName: "",
      childRollNumber: "",
      childSubjects: [],
      childEnrollments: [],
      childMarks: [],
      childAttendance: [],
      childAssignments: [],
      childStudySessions: [],
      childAlerts: [],
      childTerms: [],
      childCurrentTerm: null,
      childClassLabel: "Not available",
    };
  }

  const matchEmail = lower(childEmail);
  const matchRollNumber = lower(childRollNumber);
  const childEnrollments = enrollments.filter(
    (enrollment) =>
      lower(enrollment.student_email || enrollment.studentEmail || enrollment.created_by) === matchEmail ||
      lower(enrollment.roll_number || enrollment.rollNumber) === matchRollNumber
  );
  const childSubjectIds = new Set(childEnrollments.map((enrollment) => normalizeId(enrollment.subject_id)));
  const childTermIds = new Set(childEnrollments.map((enrollment) => normalizeId(enrollment.term_id)));
  const childSubjects = subjects.filter((subject) => childSubjectIds.has(normalizeId(subject.id)));
  const childTerms = terms
    .filter((term) => childTermIds.has(normalizeId(term.id)))
    .sort((left, right) => String(right.start_date || "").localeCompare(String(left.start_date || "")));
  const today = new Date();
  const childCurrentTerm =
    childTerms.find((term) => {
      const startDate = term?.start_date ? new Date(term.start_date) : null;
      const endDate = term?.end_date ? new Date(term.end_date) : null;
      return startDate instanceof Date &&
        endDate instanceof Date &&
        !Number.isNaN(startDate.getTime()) &&
        !Number.isNaN(endDate.getTime())
        ? startDate <= today && today <= endDate
        : false;
    }) || childTerms[0] || null;
  const childMarks = Array.from(childSubjectIds).flatMap((subjectId) =>
    filterEmailScopedRecords(marks, subjectId, childEmail)
  );
  const childAttendance = Array.from(childSubjectIds).flatMap((subjectId) =>
    filterEmailScopedRecords(attendance, subjectId, childEmail)
  );
  const childAssignments = assignments.filter((assignment) =>
    childSubjectIds.has(normalizeId(assignment.subject_id))
  );
  const childStudySessions = studySessions.filter((session) => {
    const recordEmail = lower(session.student_email || session.studentEmail || session.created_by);
    return recordEmail ? recordEmail === matchEmail : childSubjectIds.has(normalizeId(session.subject_id));
  });
  const childAlerts = interventions.filter((alert) => {
    if (!childSubjectIds.has(normalizeId(alert.subject_id))) {
      return false;
    }

    const recordEmail = lower(alert.student_email || alert.studentEmail || alert.created_by);
    return !recordEmail || recordEmail === matchEmail;
  });
  const semesterLabels = [...new Set(childSubjects.map((subject) => subject.semester).filter(Boolean))];
  const childClassLabel =
    childCurrentTerm?.name ||
    (semesterLabels.length === 1
      ? `Semester ${semesterLabels[0]}`
      : semesterLabels.length > 1
        ? `Semesters ${semesterLabels.join(", ")}`
        : "Not available");

  return {
    linked: true,
    childEmail,
    childName: childName || childEmail.split("@")[0],
    childRollNumber,
    childSubjects,
    childEnrollments,
    childMarks,
    childAttendance,
    childAssignments,
    childStudySessions,
    childAlerts,
    childTerms,
    childCurrentTerm,
    childClassLabel,
  };
}

export function useAcademicEntities() {
  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects"],
    queryFn: () => entities.Subject.list(),
    initialData: [],
  });

  const { data: marks = [] } = useQuery({
    queryKey: ["marks"],
    queryFn: () => entities.Mark.list("-date"),
    initialData: [],
  });

  const { data: assignments = [] } = useQuery({
    queryKey: ["assignments"],
    queryFn: () => entities.Assignment.list("-due_date"),
    initialData: [],
  });

  const { data: attendance = [] } = useQuery({
    queryKey: ["attendance"],
    queryFn: () => entities.AttendanceRecord.list("-date"),
    initialData: [],
  });

  const { data: interventions = [] } = useQuery({
    queryKey: ["interventions"],
    queryFn: () => entities.AIIntervention.list("-created_date"),
    initialData: [],
  });

  const { data: studySessions = [] } = useQuery({
    queryKey: ["study-sessions"],
    queryFn: () => entities.StudySession.list("-date"),
    initialData: [],
  });

  const { data: enrollments = [] } = useQuery({
    queryKey: ["enrollments"],
    queryFn: () => entities.Enrollment.list(),
    initialData: [],
  });

  const { data: terms = [] } = useQuery({
    queryKey: ["terms"],
    queryFn: () => entities.Term.list("-start_date"),
    initialData: [],
  });

  const { data: gradingResults = [] } = useQuery({
    queryKey: ["grading-results"],
    queryFn: () => entities.GradingResult.list("-grading_date"),
    initialData: [],
  });

  const { data: assignmentSubmissions = [] } = useQuery({
    queryKey: ["assignment-submissions"],
    queryFn: () => entities.AssignmentSubmission.list("-submitted_at"),
    initialData: [],
  });

  return {
    subjects,
    marks,
    assignments,
    attendance,
    interventions,
    studySessions,
    enrollments,
    terms,
    gradingResults,
    assignmentSubmissions,
  };
}

