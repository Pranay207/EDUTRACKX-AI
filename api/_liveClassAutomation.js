import crypto from "node:crypto";
import { createSupabaseAdminClient, hasSupabaseServerAccess } from "./_integrations.js";

const LIVE_CLASS_REMINDER_MINUTES = 15;

function normalizeId(value) {
  return value === null || value === undefined ? "" : String(value);
}

function lower(value) {
  return String(value || "").trim().toLowerCase();
}

function toNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function getLiveClassStartDate(liveClass = {}) {
  const dateValue = String(liveClass.scheduled_date || "").trim();
  const timeValue = String(liveClass.scheduled_time || "00:00").trim();
  const date = new Date(`${dateValue}T${timeValue}`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getLiveClassEndDate(liveClass = {}) {
  const start = getLiveClassStartDate(liveClass);
  if (!start) return null;
  return new Date(start.getTime() + toNumber(liveClass.duration_minutes, 0) * 60 * 1000);
}

function getMinutesUntilLiveClass(liveClass = {}, now = new Date()) {
  const start = getLiveClassStartDate(liveClass);
  if (!start) return null;
  return Math.round((start.getTime() - now.getTime()) / (60 * 1000));
}

function getLiveClassRuntimeStatus(liveClass = {}, now = new Date()) {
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

function isReminderDue(liveClass = {}, now = new Date()) {
  if (liveClass.reminder_sent_at) {
    return false;
  }

  const minutesUntil = getMinutesUntilLiveClass(liveClass, now);
  return minutesUntil !== null && minutesUntil > 0 && minutesUntil <= LIVE_CLASS_REMINDER_MINUTES;
}

function getEnrolledStudentsForLiveClass(liveClass = {}, enrollments = []) {
  const subjectId = normalizeId(liveClass.subject_id);
  return enrollments
    .filter(
      (enrollment) =>
        String(enrollment.status || "").toLowerCase() !== "dropped" &&
        normalizeId(enrollment.subject_id) === subjectId
    )
    .map((enrollment, index) => ({
      key: normalizeId(enrollment.student_id || enrollment.studentId || enrollment.created_by_id || enrollment.id || `student-${index}`),
      email: String(enrollment.student_email || enrollment.studentEmail || enrollment.created_by || "").trim().toLowerCase(),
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
    }));
}

function findClassAttendanceEntry(entries = [], liveClassId, student = {}) {
  return (
    entries.find((entry) => {
      if (normalizeId(entry.class_id) !== normalizeId(liveClassId)) {
        return false;
      }

      const entryEmail = lower(entry.student_email || entry.studentEmail);
      const entryId = normalizeId(entry.student_id || entry.studentId);
      return (entryEmail && entryEmail === lower(student.email)) || (entryId && entryId === normalizeId(student.key));
    }) || null
  );
}

function findAttendanceRecord(records = [], liveClass = {}, student = {}) {
  return (
    records.find((record) => {
      if (normalizeId(record.subject_id) !== normalizeId(liveClass.subject_id)) {
        return false;
      }

      if (String(record.date || "").slice(0, 10) !== String(liveClass.scheduled_date || "").slice(0, 10)) {
        return false;
      }

      const recordEmail = lower(record.student_email || record.studentEmail || record.created_by);
      const recordId = normalizeId(record.student_id || record.studentId || record.created_by_id);
      return (recordEmail && recordEmail === lower(student.email)) || (recordId && recordId === normalizeId(student.key));
    }) || null
  );
}

function buildAttendanceRecordPayload({ liveClass, student, status, joinedAt, capturedBy }) {
  return {
    subject_id: liveClass.subject_id,
    date: String(liveClass.scheduled_date || "").slice(0, 10),
    status,
    student_email: student.email || "",
    student_name: student.name || "",
    student_id: student.key || "",
    attendance_mode: "online_class",
    live_class_id: liveClass.id,
    live_class_topic: liveClass.topic || "",
    online_joined_at: joinedAt || "",
    attendance_captured_by: capturedBy || "",
  };
}

function buildAttendanceAlertMessage({ studentName, subjectName, date }) {
  const resolvedStudent = studentName || "Your child";
  const resolvedSubject = subjectName || "class";
  const resolvedDate = date || "today";

  return `${resolvedStudent} was marked absent for ${resolvedSubject} on ${resolvedDate}. Please review the attendance record in EduTrackX and contact the school if this needs correction.`;
}

function buildReminderMessage(liveClass = {}) {
  return `${liveClass.subject_name || "Class"} starts in 15 minutes. Topic: ${liveClass.topic || "Online session"}. Open EduTrackX now and tap Join Class when ready.`;
}

function summarizeLiveClass({ liveClass, enrollments = [], classAttendance = [] }) {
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

function sortLiveClassesByStart(liveClasses = []) {
  return [...liveClasses].sort((left, right) => {
    const leftStart = getLiveClassStartDate(left)?.getTime() || 0;
    const rightStart = getLiveClassStartDate(right)?.getTime() || 0;
    return leftStart - rightStart;
  });
}

function updateRowById(rows = [], nextRow = {}) {
  const index = rows.findIndex((row) => String(row?.id || "") === String(nextRow?.id || ""));
  if (index === -1) {
    return [...rows, nextRow];
  }

  return rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...nextRow } : row));
}

async function listTableRows(supabase, table) {
  const { data, error } = await supabase.from(table).select("*");
  if (error) {
    throw error;
  }
  return data ?? [];
}

async function sendInAppNotification(supabase, payload) {
  const notificationPayload = {
    id: payload.id || crypto.randomUUID(),
    title: payload.title || "Notification",
    message: payload.message || "",
    target_email: payload.target_email || "",
    audience: payload.audience || "all",
    channel: payload.channel || "in_app",
    status: payload.status || "published",
    created_by: payload.created_by || "system@edutrackx",
    live_class_id: payload.live_class_id || "",
    subject_id: payload.subject_id || "",
    student_email: payload.student_email || "",
    parent_email: payload.parent_email || "",
    attendance_record_id: payload.attendance_record_id || "",
    class_name: payload.class_name || "",
    section_name: payload.section_name || "",
    created_date: payload.created_date || new Date().toISOString(),
  };

  const { data, error } = await supabase.from("SystemNotification").insert(notificationPayload).select("*").single();
  if (error) {
    throw error;
  }
  return data ?? notificationPayload;
}

async function createParentCommunicationLog(supabase, payload) {
  if (!payload.parent_email) {
    return null;
  }

  const logPayload = {
    id: payload.id || crypto.randomUUID(),
    teacher_email: payload.teacher_email || "system@edutrackx",
    student_name: payload.student_name || "",
    student_email: payload.student_email || "",
    parent_email: payload.parent_email || "",
    message: payload.message || "",
    subject_name: payload.subject_name || "",
    communication_type: payload.communication_type || "online_class_absent",
    related_date: payload.related_date || "",
    created_date: payload.created_date || new Date().toISOString(),
  };

  const { data, error } = await supabase.from("ParentCommunicationLog").insert(logPayload).select("*").single();
  if (error) {
    throw error;
  }

  return data ?? logPayload;
}

async function claimReminderWindow(supabase, liveClassId, nowIso) {
  const { data, error } = await supabase
    .from("LiveClass")
    .update({ reminder_sent_at: nowIso })
    .eq("id", liveClassId)
    .is("reminder_sent_at", null)
    .select("*")
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

async function markLiveClassStarted(supabase, liveClass, nowIso) {
  if (String(liveClass.status || "").toLowerCase() === "completed") {
    return liveClass;
  }

  const nextStatus = String(liveClass.status || "").toLowerCase() === "live" ? "live" : "live";
  const { data, error } = await supabase
    .from("LiveClass")
    .update({
      status: nextStatus,
      live_started_at: liveClass.live_started_at || nowIso,
      started_by: liveClass.started_by || "system@edutrackx",
    })
    .eq("id", liveClass.id)
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data ?? { ...liveClass, status: nextStatus, live_started_at: liveClass.live_started_at || nowIso };
}

async function upsertAttendanceRecord(supabase, { liveClass, student, status, joinedAt, capturedBy }, records) {
  const payload = buildAttendanceRecordPayload({
    liveClass,
    student,
    status,
    joinedAt,
    capturedBy,
  });

  const existingRecord = findAttendanceRecord(records, liveClass, student);

  if (existingRecord?.id) {
    const { data, error } = await supabase
      .from("AttendanceRecord")
      .update(payload)
      .eq("id", existingRecord.id)
      .select("*")
      .single();

    if (error) {
      throw error;
    }

    return data ?? { ...payload, id: existingRecord.id };
  }

  const { data, error } = await supabase.from("AttendanceRecord").insert(payload).select("*").single();

  if (error) {
    throw error;
  }

  return data ?? payload;
}

async function finalizeLiveClassOnServer({
  supabase,
  liveClass,
  enrollments,
  classAttendance,
  attendanceRecords,
  nowIso,
}) {
  const roster = getEnrolledStudentsForLiveClass(liveClass, enrollments);
  let nextClassAttendance = [...classAttendance];
  let nextAttendanceRecords = [...attendanceRecords];
  const notificationJobs = [];
  let absencesCreated = 0;

  for (const student of roster) {
    const scopedEntries = nextClassAttendance.filter((entry) => normalizeId(entry.class_id) === normalizeId(liveClass.id));
    let classAttendanceEntry = findClassAttendanceEntry(scopedEntries, liveClass.id, student);
    let status = String(classAttendanceEntry?.status || "absent").toLowerCase();
    let createdAbsence = false;

    if (!classAttendanceEntry?.id) {
      const newEntryPayload = {
        id: crypto.randomUUID(),
        class_id: liveClass.id,
        subject_id: liveClass.subject_id,
        student_email: student.email || "",
        student_name: student.name || "",
        student_id: student.key || "",
        joined_at: "",
        status: "absent",
        recorded_by: "system@edutrackx",
        created_date: nowIso,
      };

      const { data, error } = await supabase.from("ClassAttendance").insert(newEntryPayload).select("*").single();
      if (error) {
        throw error;
      }

      classAttendanceEntry = data ?? newEntryPayload;
      nextClassAttendance = updateRowById(nextClassAttendance, classAttendanceEntry);
      status = "absent";
      createdAbsence = true;
      absencesCreated += 1;
    }

    const joinedAt = classAttendanceEntry?.joined_at || "";
    const savedRecord = await upsertAttendanceRecord(
      supabase,
      {
        liveClass,
        student,
        status,
        joinedAt,
        capturedBy: "system@edutrackx",
      },
      nextAttendanceRecords
    );

    nextAttendanceRecords = updateRowById(nextAttendanceRecords, savedRecord);

    if (status === "absent" && createdAbsence) {
      const message = buildAttendanceAlertMessage({
        studentName: student.name,
        subjectName: liveClass.subject_name || liveClass.topic,
        date: liveClass.scheduled_date,
      });

      if (student.email) {
        notificationJobs.push(
          sendInAppNotification(supabase, {
            title: "Missed Online Class",
            message,
            target_email: student.email,
            audience: "students",
            channel: "in_app",
            status: "published",
            created_by: "system@edutrackx",
            live_class_id: liveClass.id,
            subject_id: liveClass.subject_id,
            student_email: student.email,
          })
        );
      }

      if (student.parentEmail) {
        notificationJobs.push(
          sendInAppNotification(supabase, {
            title: "Missed Online Class",
            message,
            target_email: student.parentEmail,
            audience: "parents",
            channel: "in_app",
            status: "published",
            created_by: "system@edutrackx",
            live_class_id: liveClass.id,
            subject_id: liveClass.subject_id,
            student_email: student.email,
            parent_email: student.parentEmail,
          })
        );

        notificationJobs.push(
          createParentCommunicationLog(supabase, {
            teacher_email: "system@edutrackx",
            student_name: student.name,
            student_email: student.email,
            parent_email: student.parentEmail,
            message,
            subject_name: liveClass.subject_name || "",
            communication_type: "online_class_absent",
            related_date: liveClass.scheduled_date,
          })
        );
      }
    }
  }

  const notificationResults = await Promise.allSettled(notificationJobs);
  const notificationErrors = notificationResults.filter((result) => result.status === "rejected");
  const summary = summarizeLiveClass({
    liveClass,
    enrollments,
    classAttendance: nextClassAttendance,
  });

  const { data: updatedLiveClass, error } = await supabase
    .from("LiveClass")
    .update({
      status: "completed",
      completed_at: nowIso,
      live_started_at: liveClass.live_started_at || liveClass.started_at || liveClass.completed_at || nowIso,
      present_count: summary.present,
      late_count: summary.late,
      absent_count: summary.absent,
      attendance_rate: summary.attendanceRate,
    })
    .eq("id", liveClass.id)
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return {
    liveClass: updatedLiveClass ?? liveClass,
    summary,
    absencesCreated,
    notificationFailures: notificationErrors.length,
    nextClassAttendance,
    nextAttendanceRecords,
  };
}

export async function runLiveClassAutomation({ now = new Date() } = {}) {
  if (!hasSupabaseServerAccess()) {
    return {
      ok: false,
      skipped: true,
      reason: "server_database_not_configured",
      remindersSent: 0,
      classesStarted: 0,
      classesFinalized: 0,
      absencesCreated: 0,
      notificationFailures: 0,
    };
  }

  const supabase = createSupabaseAdminClient();
  const nowIso = now.toISOString();
  const [liveClasses, enrollments, classAttendanceSeed, attendanceRecordsSeed] = await Promise.all([
    listTableRows(supabase, "LiveClass"),
    listTableRows(supabase, "Enrollment"),
    listTableRows(supabase, "ClassAttendance"),
    listTableRows(supabase, "AttendanceRecord"),
  ]);

  let classAttendance = classAttendanceSeed;
  let attendanceRecords = attendanceRecordsSeed;
  const sortedLiveClasses = sortLiveClassesByStart(liveClasses);
  const result = {
    ok: true,
    remindersSent: 0,
    classesStarted: 0,
    classesFinalized: 0,
    absencesCreated: 0,
    notificationFailures: 0,
    processedLiveClasses: [],
  };

  for (const liveClass of sortedLiveClasses) {
    const runtimeStatus = getLiveClassRuntimeStatus(liveClass, now);

    if (runtimeStatus === "scheduled" && isReminderDue(liveClass, now)) {
      const claimedReminder = await claimReminderWindow(supabase, liveClass.id, nowIso);

      if (claimedReminder) {
        const roster = getEnrolledStudentsForLiveClass(liveClass, enrollments).filter((student) => student.email);
        const reminderJobs = roster.map((student) =>
          sendInAppNotification(supabase, {
            title: `Live in 15 min: ${liveClass.subject_name || "Class"}`,
            message: buildReminderMessage(liveClass),
            target_email: student.email,
            audience: "students",
            channel: "in_app",
            status: "published",
            created_by: "system@edutrackx",
            live_class_id: liveClass.id,
            subject_id: liveClass.subject_id,
            student_email: student.email,
          })
        );

        const reminderResults = await Promise.allSettled(reminderJobs);
        result.remindersSent += 1;
        result.notificationFailures += reminderResults.filter((item) => item.status === "rejected").length;
      }
    }

    if (runtimeStatus === "live" && String(liveClass.status || "").toLowerCase() !== "completed") {
      if (String(liveClass.status || "").toLowerCase() !== "live" || !liveClass.live_started_at) {
        await markLiveClassStarted(supabase, liveClass, nowIso);
        result.classesStarted += 1;
      }
    }

    if (runtimeStatus === "ended" && String(liveClass.status || "").toLowerCase() !== "completed") {
      const finalized = await finalizeLiveClassOnServer({
        supabase,
        liveClass,
        enrollments,
        classAttendance,
        attendanceRecords,
        nowIso,
      });

      result.classesFinalized += 1;
      result.absencesCreated += finalized.absencesCreated;
      result.notificationFailures += finalized.notificationFailures;
      classAttendance = finalized.nextClassAttendance;
      attendanceRecords = finalized.nextAttendanceRecords;
      result.processedLiveClasses.push({
        id: finalized.liveClass.id,
        status: finalized.liveClass.status,
        summary: finalized.summary,
      });
    }
  }

  return result;
}

export function shouldAllowAutomationRequest(req) {
  const cronSecret = String(process.env.CRON_SECRET || "").trim();
  if (!cronSecret) {
    return true;
  }

  const authHeader = String(req?.headers?.authorization || req?.headers?.Authorization || "").trim();
  return authHeader === `Bearer ${cronSecret}`;
}
