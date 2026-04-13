import {
  calculateAttendancePercentage,
  calculateAveragePercentage,
  getGradePoint,
  getLetterGrade,
  getRiskStatus,
  normalizeId,
  normalizeRole,
} from "@/lib/portalData";

const OFFICIAL_DOCUMENTS_KEY = "edutrackx_shared_official_documents";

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

function readStore() {
  if (!hasStorage()) return [];
  return safeParse(window.localStorage.getItem(OFFICIAL_DOCUMENTS_KEY), []);
}

function writeStore(value) {
  if (!hasStorage()) return;
  window.localStorage.setItem(OFFICIAL_DOCUMENTS_KEY, JSON.stringify(value));
}

function lower(value) {
  return String(value || "").trim().toLowerCase();
}

function nowIso() {
  return new Date().toISOString();
}

function makeId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function sortDocuments(rows = []) {
  return [...rows].sort((left, right) =>
    `${right.issue_date || ""}${right.created_date || ""}`.localeCompare(
      `${left.issue_date || ""}${left.created_date || ""}`
    )
  );
}

function toNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function formatMetric(value, suffix = "") {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "N/A";
  }
  return `${Number(value).toFixed(1)}${suffix}`;
}

function formatGpa(value) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "N/A";
  }
  return Number(value).toFixed(2);
}

function sanitizeSubjectRow(row = {}) {
  return {
    subject_id: String(row.subject_id || "").trim(),
    subject_name: String(row.subject_name || "").trim(),
    subject_code: String(row.subject_code || "").trim(),
    teacher_name: String(row.teacher_name || "").trim(),
    assessment_count: Number(row.assessment_count || 0),
    average_marks: row.average_marks === null || row.average_marks === undefined ? null : Number(row.average_marks),
    attendance_percentage:
      row.attendance_percentage === null || row.attendance_percentage === undefined
        ? null
        : Number(row.attendance_percentage),
    letter_grade: String(row.letter_grade || "").trim(),
    grade_point: row.grade_point === null || row.grade_point === undefined ? null : Number(row.grade_point),
  };
}

function sanitizeSnapshot(snapshot = {}) {
  return {
    subject_rows: Array.isArray(snapshot.subject_rows) ? snapshot.subject_rows.map(sanitizeSubjectRow) : [],
    overall_average:
      snapshot.overall_average === null || snapshot.overall_average === undefined
        ? null
        : Number(snapshot.overall_average),
    overall_attendance:
      snapshot.overall_attendance === null || snapshot.overall_attendance === undefined
        ? null
        : Number(snapshot.overall_attendance),
    gpa: snapshot.gpa === null || snapshot.gpa === undefined ? null : Number(snapshot.gpa),
    subject_count: Number(snapshot.subject_count || 0),
    risk_status: String(snapshot.risk_status || "").trim(),
  };
}

function sanitizeDocument(payload = {}) {
  return {
    id: payload.id || makeId(),
    document_type: String(payload.document_type || "report_card").trim().toLowerCase(),
    title: String(payload.title || "").trim(),
    category: String(payload.category || "").trim().toLowerCase(),
    term_id: String(payload.term_id || "").trim(),
    term_name: String(payload.term_name || "").trim(),
    student_email: lower(payload.student_email),
    student_name: String(payload.student_name || "").trim(),
    parent_email: lower(payload.parent_email),
    class_name: String(payload.class_name || "").trim(),
    section_name: String(payload.section_name || "").trim(),
    roll_number: String(payload.roll_number || "").trim(),
    issue_date: String(payload.issue_date || "").trim(),
    issued_by: lower(payload.issued_by),
    issued_by_name: String(payload.issued_by_name || "").trim(),
    signatory_name: String(payload.signatory_name || "").trim(),
    signatory_title: String(payload.signatory_title || "").trim(),
    remarks: String(payload.remarks || "").trim(),
    citation: String(payload.citation || "").trim(),
    summary: String(payload.summary || "").trim(),
    academic_snapshot: sanitizeSnapshot(payload.academic_snapshot),
    status: String(payload.status || "issued").trim().toLowerCase(),
    created_date: payload.created_date || nowIso(),
    updated_date: payload.updated_date || nowIso(),
  };
}

function recordBelongsToStudent(record = {}, student = {}) {
  const recordEmail = lower(record.student_email || record.studentEmail || record.created_by || record.email);
  const recordStudentId = normalizeId(record.student_id || record.studentId || record.created_by_id);
  const studentEmail = lower(student.student_email);
  const studentId = normalizeId(student.student_id);

  return Boolean(
    (recordEmail && studentEmail && recordEmail === studentEmail) ||
      (recordStudentId && studentId && recordStudentId === studentId)
  );
}

export function buildDocumentStudentOptions(enrollments = []) {
  const byEmail = new Map();

  enrollments
    .filter((enrollment) => String(enrollment.status || "").toLowerCase() !== "dropped")
    .forEach((enrollment, index) => {
      const studentEmail = lower(enrollment.student_email || enrollment.studentEmail || enrollment.created_by);
      const studentId = String(
        enrollment.student_id || enrollment.studentId || enrollment.created_by_id || enrollment.id || `student-${index}`
      ).trim();
      const key = studentEmail || studentId;

      if (!key || byEmail.has(key)) {
        return;
      }

      byEmail.set(key, {
        student_email: studentEmail,
        student_id: studentId,
        student_name:
          enrollment.student_name ||
          enrollment.studentName ||
          (studentEmail ? studentEmail.split("@")[0] : `Student ${index + 1}`),
        parent_email: lower(enrollment.parent_email || enrollment.parentEmail),
        class_name: String(enrollment.class_name || "").trim(),
        section_name: String(enrollment.section_name || "").trim(),
        roll_number: String(enrollment.roll_number || enrollment.rollNumber || studentId).trim(),
      });
    });

  return [...byEmail.values()].sort((left, right) =>
    `${left.student_name}-${left.class_name}-${left.section_name}`.localeCompare(
      `${right.student_name}-${right.class_name}-${right.section_name}`
    )
  );
}

function getStudentContext(studentEmail, enrollments = []) {
  const students = buildDocumentStudentOptions(enrollments);
  return students.find((student) => lower(student.student_email) === lower(studentEmail)) || null;
}

function buildAcademicSnapshot({
  student,
  termId,
  subjects = [],
  marks = [],
  attendance = [],
  enrollments = [],
}) {
  const scopedEnrollments = enrollments.filter((enrollment) => {
    if (String(enrollment.status || "").toLowerCase() === "dropped") {
      return false;
    }

    const matchesStudent = lower(enrollment.student_email || enrollment.studentEmail || enrollment.created_by) === lower(student.student_email);
    const matchesTerm = !termId || normalizeId(enrollment.term_id) === normalizeId(termId);
    return matchesStudent && matchesTerm;
  });

  const subjectRows = scopedEnrollments.map((enrollment) => {
    const subjectId = normalizeId(enrollment.subject_id);
    const subject = subjects.find((subjectRow) => normalizeId(subjectRow.id) === subjectId);
    const subjectMarks = marks.filter(
      (mark) => normalizeId(mark.subject_id) === subjectId && recordBelongsToStudent(mark, student)
    );
    const subjectAttendance = attendance.filter(
      (record) => normalizeId(record.subject_id) === subjectId && recordBelongsToStudent(record, student)
    );
    const averageMarks = subjectMarks.length ? calculateAveragePercentage(subjectMarks) : null;
    const attendancePercentage = subjectAttendance.length ? calculateAttendancePercentage(subjectAttendance) : null;

    return sanitizeSubjectRow({
      subject_id: subjectId,
      subject_name: subject?.name || enrollment.subject_name || "Subject",
      subject_code: subject?.code || "",
      teacher_name: subject?.teacher || subject?.teacher_name || "",
      assessment_count: subjectMarks.length,
      average_marks: averageMarks,
      attendance_percentage: attendancePercentage,
      letter_grade: getLetterGrade(averageMarks),
      grade_point: getGradePoint(averageMarks),
    });
  });

  const allMarks = marks.filter((mark) => subjectRows.some((row) => normalizeId(row.subject_id) === normalizeId(mark.subject_id)) && recordBelongsToStudent(mark, student));
  const allAttendance = attendance.filter(
    (record) => subjectRows.some((row) => normalizeId(row.subject_id) === normalizeId(record.subject_id)) && recordBelongsToStudent(record, student)
  );

  const gradePoints = subjectRows.map((row) => row.grade_point).filter((value) => value !== null);
  const overallAverage = allMarks.length
    ? calculateAveragePercentage(allMarks)
    : subjectRows.some((row) => row.average_marks !== null)
      ? subjectRows.reduce((sum, row) => sum + toNumber(row.average_marks), 0) /
        subjectRows.filter((row) => row.average_marks !== null).length
      : null;
  const overallAttendance = allAttendance.length ? calculateAttendancePercentage(allAttendance) : null;
  const gpa = gradePoints.length ? gradePoints.reduce((sum, value) => sum + value, 0) / gradePoints.length : null;

  return sanitizeSnapshot({
    subject_rows: subjectRows,
    overall_average: overallAverage,
    overall_attendance: overallAttendance,
    gpa,
    subject_count: subjectRows.length,
    risk_status: getRiskStatus(overallAttendance, overallAverage),
  });
}

function getTermLabel(termId, terms = []) {
  if (!termId) {
    return "All Active Terms";
  }

  return terms.find((term) => normalizeId(term.id) === normalizeId(termId))?.name || "Selected Term";
}

function getCertificateDefaults({ student, category, termName, snapshot }) {
  const studentName = student.student_name || student.student_email || "Student";
  const periodLabel = termName ? ` during ${termName}` : "";

  if (category === "attendance_honors") {
    return {
      title: "Certificate of Attendance Honors",
      citation: `${studentName} is recognized for consistent attendance${periodLabel} with an attendance record of ${formatMetric(snapshot.overall_attendance, "%")}.`,
      summary: `Attendance honors awarded with ${formatMetric(snapshot.overall_attendance, "%")} attendance.`,
    };
  }

  if (category === "course_completion") {
    return {
      title: "Course Completion Certificate",
      citation: `${studentName} has successfully completed the academic requirements${periodLabel} across ${snapshot.subject_count} subject${snapshot.subject_count === 1 ? "" : "s"}.`,
      summary: `Completed ${snapshot.subject_count} enrolled subjects${periodLabel}.`,
    };
  }

  if (category === "participation") {
    return {
      title: "Certificate of Participation",
      citation: `${studentName} is appreciated for active participation and continued engagement${periodLabel}.`,
      summary: "Recognized for participation and school engagement.",
    };
  }

  if (category === "leadership") {
    return {
      title: "Leadership Recognition Certificate",
      citation: `${studentName} is recognized for leadership, responsibility, and positive contribution to the learning environment${periodLabel}.`,
      summary: "Recognized for leadership and positive school contribution.",
    };
  }

  return {
    title: "Certificate of Academic Excellence",
    citation: `${studentName} is awarded for strong academic performance${periodLabel} with an overall average of ${formatMetric(snapshot.overall_average, "%")} and a GPA of ${formatGpa(snapshot.gpa)}.`,
    summary: `Academic excellence awarded with ${formatMetric(snapshot.overall_average, "%")} overall performance.`,
  };
}

export async function listIssuedDocuments() {
  return sortDocuments(readStore().map(sanitizeDocument));
}

export async function issueReportCard(payload = {}, context = {}) {
  const documents = readStore().map(sanitizeDocument);
  const student = getStudentContext(payload.student_email, context.enrollments || []);

  if (!student) {
    throw new Error("Select a student with an active enrollment before issuing a report card.");
  }

  const academicSnapshot = buildAcademicSnapshot({
    student,
    termId: payload.term_id,
    subjects: context.subjects,
    marks: context.marks,
    attendance: context.attendance,
    enrollments: context.enrollments,
  });

  if (academicSnapshot.subject_rows.length === 0) {
    throw new Error("This student has no active enrolled subjects for the selected term.");
  }

  const termName = getTermLabel(payload.term_id, context.terms || []);
  const document = sanitizeDocument({
    id: payload.id || makeId(),
    document_type: "report_card",
    title: payload.title || `${termName} Report Card`,
    term_id: payload.term_id || "",
    term_name: termName,
    student_email: student.student_email,
    student_name: student.student_name,
    parent_email: student.parent_email,
    class_name: student.class_name,
    section_name: student.section_name,
    roll_number: student.roll_number,
    issue_date: payload.issue_date || new Date().toISOString().slice(0, 10),
    issued_by: payload.issued_by,
    issued_by_name: payload.issued_by_name,
    signatory_name: payload.signatory_name || payload.issued_by_name || "Academic Office",
    signatory_title: payload.signatory_title || "Academic Office",
    remarks:
      payload.remarks ||
      `Overall performance is ${formatMetric(academicSnapshot.overall_average, "%")} with ${formatMetric(
        academicSnapshot.overall_attendance,
        "%"
      )} attendance.`,
    summary: `Official report card issued for ${termName}. GPA ${formatGpa(academicSnapshot.gpa)}.`,
    academic_snapshot: academicSnapshot,
    status: "issued",
    created_date: nowIso(),
    updated_date: nowIso(),
  });

  writeStore([document, ...documents]);
  return document;
}

export async function issueCertificate(payload = {}, context = {}) {
  const documents = readStore().map(sanitizeDocument);
  const student = getStudentContext(payload.student_email, context.enrollments || []);

  if (!student) {
    throw new Error("Select a student with an active enrollment before issuing a certificate.");
  }

  const academicSnapshot = buildAcademicSnapshot({
    student,
    termId: payload.term_id,
    subjects: context.subjects,
    marks: context.marks,
    attendance: context.attendance,
    enrollments: context.enrollments,
  });
  const termName = getTermLabel(payload.term_id, context.terms || []);
  const defaults = getCertificateDefaults({
    student,
    category: payload.category || "academic_excellence",
    termName,
    snapshot: academicSnapshot,
  });

  const document = sanitizeDocument({
    id: payload.id || makeId(),
    document_type: "certificate",
    category: payload.category || "academic_excellence",
    title: payload.title || defaults.title,
    citation: payload.citation || defaults.citation,
    summary: defaults.summary,
    term_id: payload.term_id || "",
    term_name: termName,
    student_email: student.student_email,
    student_name: student.student_name,
    parent_email: student.parent_email,
    class_name: student.class_name,
    section_name: student.section_name,
    roll_number: student.roll_number,
    issue_date: payload.issue_date || new Date().toISOString().slice(0, 10),
    issued_by: payload.issued_by,
    issued_by_name: payload.issued_by_name,
    signatory_name: payload.signatory_name || payload.issued_by_name || "Academic Office",
    signatory_title: payload.signatory_title || "Academic Office",
    remarks: payload.remarks || "",
    academic_snapshot: academicSnapshot,
    status: "issued",
    created_date: nowIso(),
    updated_date: nowIso(),
  });

  writeStore([document, ...documents]);
  return document;
}

export function filterIssuedDocumentsForRole({ documents = [], role, user }) {
  const normalizedRole = normalizeRole(role || user?.role);
  const email = lower(user?.email);
  const childEmail = lower(user?.child_email || user?.childEmail || user?.student_email || user?.studentEmail);

  if (normalizedRole === "admin") {
    return sortDocuments(documents.map(sanitizeDocument));
  }

  if (normalizedRole === "parent") {
    return sortDocuments(
      documents
        .map(sanitizeDocument)
        .filter(
          (document) => lower(document.parent_email) === email || lower(document.student_email) === childEmail
        )
    );
  }

  return sortDocuments(documents.map(sanitizeDocument).filter((document) => lower(document.student_email) === email));
}

export function getDocumentBadgeClass(documentType = "report_card") {
  return documentType === "certificate" ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-700";
}

export function summarizeIssuedDocuments(documents = []) {
  const uniqueStudents = new Set();

  return documents.reduce(
    (summary, document) => {
      const sanitized = sanitizeDocument(document);
      summary.total += 1;
      if (sanitized.document_type === "report_card") summary.report_cards += 1;
      if (sanitized.document_type === "certificate") summary.certificates += 1;
      if (sanitized.student_email) {
        uniqueStudents.add(sanitized.student_email);
      }
      summary.students = uniqueStudents.size;
      return summary;
    },
    {
      total: 0,
      report_cards: 0,
      certificates: 0,
      students: 0,
    }
  );
}

export function openIssuedDocumentWindow({ document, organizationName = "EduTrackX" }) {
  if (typeof window === "undefined") {
    return;
  }

  const target = sanitizeDocument(document);
  const popup = window.open("", "_blank", "width=1000,height=800");

  if (!popup) {
    throw new Error("Allow pop-ups to print official documents.");
  }

  const subjectRowsMarkup = target.academic_snapshot.subject_rows
    .map(
      (row) => `
        <tr>
          <td>${row.subject_name}</td>
          <td>${row.subject_code || "-"}</td>
          <td>${formatMetric(row.average_marks, "%")}</td>
          <td>${row.letter_grade || "-"}</td>
          <td>${formatMetric(row.attendance_percentage, "%")}</td>
        </tr>
      `
    )
    .join("");

  const reportCardBody = `
    <div class="sheet">
      <div class="head report-head">
        <div>
          <div class="eyebrow">Official Academic Document</div>
          <h1>${organizationName}</h1>
          <p>${target.title}</p>
        </div>
        <div class="pill">Issued ${target.issue_date}</div>
      </div>
      <div class="section grid">
        <div class="box">
          <div class="label">Student</div>
          <div class="value">${target.student_name || target.student_email}</div>
          <div class="meta">${target.student_email || "-"}</div>
        </div>
        <div class="box">
          <div class="label">Class / Section</div>
          <div class="value">${[target.class_name, target.section_name].filter(Boolean).join(" / ") || "Not set"}</div>
          <div class="meta">Roll No: ${target.roll_number || "-"}</div>
        </div>
        <div class="box">
          <div class="label">Report Period</div>
          <div class="value">${target.term_name || "General"}</div>
          <div class="meta">Status: ${target.academic_snapshot.risk_status || "On Track"}</div>
        </div>
      </div>
      <div class="section metrics">
        <div class="metric">
          <span>Overall Average</span>
          <strong>${formatMetric(target.academic_snapshot.overall_average, "%")}</strong>
        </div>
        <div class="metric">
          <span>Attendance</span>
          <strong>${formatMetric(target.academic_snapshot.overall_attendance, "%")}</strong>
        </div>
        <div class="metric">
          <span>GPA</span>
          <strong>${formatGpa(target.academic_snapshot.gpa)}</strong>
        </div>
        <div class="metric">
          <span>Subjects</span>
          <strong>${target.academic_snapshot.subject_count}</strong>
        </div>
      </div>
      <div class="section">
        <h2>Subject Performance</h2>
        <table>
          <thead>
            <tr>
              <th>Subject</th>
              <th>Code</th>
              <th>Average</th>
              <th>Grade</th>
              <th>Attendance</th>
            </tr>
          </thead>
          <tbody>${subjectRowsMarkup}</tbody>
        </table>
      </div>
      <div class="section">
        <h2>Remarks</h2>
        <p>${target.remarks || target.summary || "Official document generated by EduTrackX."}</p>
      </div>
      <div class="signoff">
        <div>
          <div class="sign-line"></div>
          <strong>${target.signatory_name || "Academic Office"}</strong>
          <div>${target.signatory_title || "Authorized Signatory"}</div>
        </div>
      </div>
    </div>
  `;

  const certificateBody = `
    <div class="sheet certificate">
      <div class="certificate-border">
        <div class="eyebrow center">Official Recognition</div>
        <h1 class="center">${organizationName}</h1>
        <h2 class="center">${target.title}</h2>
        <p class="center subtitle">This certificate is presented to</p>
        <h3 class="center student-name">${target.student_name || target.student_email}</h3>
        <p class="center citation">${target.citation || target.summary}</p>
        <div class="center detail-row">
          <span>${target.term_name || "Current Academic Period"}</span>
          <span>${[target.class_name, target.section_name].filter(Boolean).join(" / ") || "School Record"}</span>
          <span>Issued ${target.issue_date}</span>
        </div>
        <div class="section metrics compact">
          <div class="metric">
            <span>Overall Average</span>
            <strong>${formatMetric(target.academic_snapshot.overall_average, "%")}</strong>
          </div>
          <div class="metric">
            <span>Attendance</span>
            <strong>${formatMetric(target.academic_snapshot.overall_attendance, "%")}</strong>
          </div>
          <div class="metric">
            <span>GPA</span>
            <strong>${formatGpa(target.academic_snapshot.gpa)}</strong>
          </div>
        </div>
        <div class="signoff certificate-signoff">
          <div>
            <div class="sign-line"></div>
            <strong>${target.signatory_name || "Academic Office"}</strong>
            <div>${target.signatory_title || "Authorized Signatory"}</div>
          </div>
        </div>
      </div>
    </div>
  `;

  const markup = `<!doctype html>
  <html>
    <head>
      <title>${target.title}</title>
      <style>
        body { font-family: Arial, sans-serif; background: #f8fafc; padding: 24px; color: #0f172a; }
        .sheet { max-width: 900px; margin: 0 auto; background: white; border: 1px solid #cbd5e1; border-radius: 20px; overflow: hidden; }
        .head { display: flex; justify-content: space-between; gap: 24px; padding: 28px; color: white; }
        .report-head { background: linear-gradient(135deg, #1d4ed8, #4f46e5); }
        .eyebrow { font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; opacity: 0.8; }
        .head h1, .certificate h1 { margin: 8px 0 6px; font-size: 34px; }
        .head p { margin: 0; opacity: 0.9; }
        .pill { align-self: flex-start; background: rgba(255,255,255,0.18); padding: 10px 14px; border-radius: 999px; font-size: 14px; }
        .section { padding: 24px 28px; }
        .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
        .box { border: 1px solid #e2e8f0; border-radius: 16px; padding: 16px; }
        .label { font-size: 12px; text-transform: uppercase; color: #64748b; letter-spacing: 0.08em; }
        .value { margin-top: 8px; font-size: 20px; font-weight: 700; }
        .meta { margin-top: 6px; color: #64748b; font-size: 14px; }
        .metrics { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
        .compact { grid-template-columns: repeat(3, minmax(0, 1fr)); max-width: 720px; margin: 0 auto; }
        .metric { border: 1px solid #e2e8f0; border-radius: 16px; padding: 16px; background: #f8fafc; }
        .metric span { display: block; color: #64748b; font-size: 13px; }
        .metric strong { display: block; margin-top: 8px; font-size: 24px; }
        table { width: 100%; border-collapse: collapse; }
        th, td { border-bottom: 1px solid #e2e8f0; padding: 12px 8px; text-align: left; }
        th { font-size: 13px; color: #475569; text-transform: uppercase; letter-spacing: 0.05em; }
        h2 { margin: 0 0 16px; font-size: 18px; }
        .signoff { display: flex; justify-content: flex-end; padding: 12px 28px 32px; }
        .sign-line { width: 220px; border-top: 2px solid #0f172a; margin-bottom: 8px; }
        .certificate { border: none; background: transparent; }
        .certificate-border { background: linear-gradient(180deg, #fff7ed, #ffffff 20%, #fff7ed); border: 10px solid #f59e0b; border-radius: 28px; padding: 40px 36px; min-height: 620px; }
        .center { text-align: center; }
        .certificate h2 { font-size: 30px; margin: 16px 0 10px; }
        .subtitle { font-size: 18px; color: #64748b; margin-top: 32px; }
        .student-name { font-size: 42px; margin: 18px 0; }
        .citation { font-size: 20px; line-height: 1.7; max-width: 760px; margin: 24px auto 0; }
        .detail-row { display: flex; justify-content: center; gap: 18px; margin-top: 24px; color: #475569; flex-wrap: wrap; }
        .certificate-signoff { justify-content: center; margin-top: 28px; }
        @media print {
          body { background: white; padding: 0; }
          .sheet { border: none; border-radius: 0; max-width: none; }
        }
      </style>
    </head>
    <body>
      ${target.document_type === "certificate" ? certificateBody : reportCardBody}
      <script>window.onload = () => window.print();</script>
    </body>
  </html>`;

  popup.document.open();
  popup.document.write(markup);
  popup.document.close();
}
