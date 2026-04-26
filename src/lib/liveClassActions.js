import { entities } from "@/api";
import { buildAttendanceAlertMessage } from "@/lib/communication";
import {
  formatLiveClassDateTime,
  getEnrolledStudentsForLiveClass,
  isReminderDue,
  resolveJoinStatus,
  summarizeLiveClass,
} from "@/lib/liveClasses";
import { normalizeId } from "@/lib/portalData";

function lower(value) {
  return String(value || "").trim().toLowerCase();
}

function findAttendanceEntry(entries = [], liveClassId, student = {}) {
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

function findAttendanceRecord(records = [], liveClass = {}, student = {}) {
  return records.find((record) => {
    if (normalizeId(record.subject_id) !== normalizeId(liveClass.subject_id)) {
      return false;
    }

    if (String(record.date || "").slice(0, 10) !== String(liveClass.scheduled_date || "").slice(0, 10)) {
      return false;
    }

    const recordEmail = lower(record.student_email || record.studentEmail || record.created_by);
    const recordId = normalizeId(record.student_id || record.studentId || record.created_by_id);
    const studentEmail = lower(student.email);
    const studentKey = normalizeId(student.key);
    const studentRollNumber = normalizeId(student.rollNumber || student.roll_number);
    return (
      (recordEmail && recordEmail === studentEmail) ||
      (recordId && (recordId === studentKey || recordId === studentRollNumber))
    );
  }) || null;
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

function buildClassNotificationMessage(liveClass = {}) {
  return `${liveClass.subject_name || "Class"}: ${liveClass.topic || "Online session"} is scheduled for ${formatLiveClassDateTime(liveClass)}. Check your EduTrackX dashboard and tap Join Class to enter the Virtual Classroom.`;
}

function buildReminderMessage(liveClass = {}) {
  return `${liveClass.subject_name || "Class"} starts in 15 minutes. Topic: ${liveClass.topic || "Online session"}. Open EduTrackX now and enter the Virtual Classroom when ready.`;
}

function buildRecordingMessage(liveClass = {}) {
  return `Recording available for ${liveClass.subject_name || "class"}: ${liveClass.topic || "Online session"}. Open Study Materials or the Virtual Classroom to review it.`;
}

function hasClassSectionScope(liveClass = {}) {
  return Boolean(String(liveClass.class_name || "").trim() || String(liveClass.section_name || "").trim());
}

async function publishLiveClassNotification({ liveClass, title, message, createdBy = "", fallbackStudents = [] }) {
  const classScopedPayload = {
    title,
    message,
    audience: "class_section",
    channel: "in_app",
    status: "published",
    created_by: createdBy,
    live_class_id: liveClass.id,
    subject_id: liveClass.subject_id,
    class_name: liveClass.class_name || "",
    section_name: liveClass.section_name || "",
  };

  if (hasClassSectionScope(liveClass)) {
    return entities.SystemNotification.create(classScopedPayload);
  }

  const validStudents = fallbackStudents.filter((student) => student.email);
  return Promise.all(
    validStudents.map((student) =>
      entities.SystemNotification.create({
        title,
        message,
        target_email: student.email,
        audience: "students",
        channel: "in_app",
        status: "published",
        created_by: createdBy,
        live_class_id: liveClass.id,
        subject_id: liveClass.subject_id,
      })
    )
  );
}

export async function notifyEnrolledStudentsAboutClass({ liveClass, enrollments = [], createdBy = "" }) {
  const students = getEnrolledStudentsForLiveClass(liveClass, enrollments).filter((student) => student.email);

  await publishLiveClassNotification({
    liveClass,
    title: `New Online Class: ${liveClass.subject_name || "Class"}`,
    message: buildClassNotificationMessage(liveClass),
    createdBy,
    fallbackStudents: students,
  });
}

export async function ensureLiveClassReminders({ liveClasses = [], enrollments = [], createdBy = "", now = new Date() }) {
  const dueClasses = liveClasses.filter((liveClass) => isReminderDue(liveClass, now));

  await Promise.all(
    dueClasses.map(async (liveClass) => {
      const students = getEnrolledStudentsForLiveClass(liveClass, enrollments).filter((student) => student.email);

      await publishLiveClassNotification({
        liveClass,
        title: `Live in 15 min: ${liveClass.subject_name || "Class"}`,
        message: buildReminderMessage(liveClass),
        createdBy,
        fallbackStudents: students,
      });

      await entities.LiveClass.update(liveClass.id, {
        reminder_sent_at: now.toISOString(),
      });
    })
  );
}

export async function joinLiveClass({ liveClass, student, joinedAt = new Date(), capturedBy = "" }) {
  const classAttendance = await entities.ClassAttendance.list("-created_date");
  const existingAttendance = findAttendanceEntry(classAttendance, liveClass.id, student);
  const joinedTimestamp = joinedAt.toISOString();
  const status = resolveJoinStatus(liveClass, joinedAt);

  const attendancePayload = {
    class_id: liveClass.id,
    subject_id: liveClass.subject_id,
    student_email: student.email || "",
    student_name: student.name || "",
    student_id: student.key || "",
    joined_at: joinedTimestamp,
    status,
    recorded_by: capturedBy || student.email || "",
  };

  const classAttendanceRecord = existingAttendance?.id
    ? await entities.ClassAttendance.update(existingAttendance.id, attendancePayload)
    : await entities.ClassAttendance.create(attendancePayload);

  const attendanceRecords = await entities.AttendanceRecord.list("-date");
  const existingRecord = findAttendanceRecord(attendanceRecords, liveClass, student);
  const recordPayload = buildAttendanceRecordPayload({
    liveClass,
    student,
    status,
    joinedAt: joinedTimestamp,
    capturedBy,
  });

  if (existingRecord?.id) {
    await entities.AttendanceRecord.update(existingRecord.id, recordPayload);
  } else {
    await entities.AttendanceRecord.create(recordPayload);
  }

  return {
    classAttendanceRecord,
    status,
  };
}

export async function finalizeLiveClass({
  liveClass,
  enrollments = [],
  classAttendance = [],
  createdBy = "",
  recordingUrl = "",
}) {
  const roster = getEnrolledStudentsForLiveClass(liveClass, enrollments);
  const normalizedRecordingUrl = String(recordingUrl || liveClass.recording_url || "").trim();

  if (String(liveClass.status || "").toLowerCase() === "completed") {
    const updatedLiveClass =
      normalizedRecordingUrl && normalizedRecordingUrl !== String(liveClass.recording_url || "").trim()
        ? await entities.LiveClass.update(liveClass.id, {
            recording_url: normalizedRecordingUrl,
          })
        : liveClass;

  if (normalizedRecordingUrl && normalizedRecordingUrl !== String(liveClass.recording_url || "").trim()) {
      await publishLiveClassNotification({
        liveClass: { ...liveClass, recording_url: normalizedRecordingUrl },
        title: `Recording ready: ${liveClass.subject_name || "Class"}`,
        message: buildRecordingMessage({ ...liveClass, recording_url: normalizedRecordingUrl }),
        createdBy,
        fallbackStudents: roster,
      });
    }

    return updatedLiveClass;
  }

  const attendanceRecords = await entities.AttendanceRecord.list("-date");
  const completedAt = new Date().toISOString();
  const scopedEntries = classAttendance.filter((entry) => normalizeId(entry.class_id) === normalizeId(liveClass.id));

  await Promise.all(
    roster.map(async (student) => {
      const existingClassAttendance = findAttendanceEntry(scopedEntries, liveClass.id, student);
      const status = String(existingClassAttendance?.status || "absent").toLowerCase();

      if (!existingClassAttendance?.id) {
        await entities.ClassAttendance.create({
          class_id: liveClass.id,
          subject_id: liveClass.subject_id,
          student_email: student.email || "",
          student_name: student.name || "",
          student_id: student.key || "",
          joined_at: "",
          status: "absent",
          recorded_by: createdBy,
        });
      }

      const existingRecord = findAttendanceRecord(attendanceRecords, liveClass, student);
      const recordPayload = buildAttendanceRecordPayload({
        liveClass,
        student,
        status,
        joinedAt: existingClassAttendance?.joined_at || "",
        capturedBy: createdBy,
      });

      if (existingRecord?.id) {
        await entities.AttendanceRecord.update(existingRecord.id, recordPayload);
      } else {
        await entities.AttendanceRecord.create(recordPayload);
      }

      if (status === "absent" && student.parentEmail) {
        const message = buildAttendanceAlertMessage({
          studentName: student.name,
          subjectName: liveClass.subject_name || liveClass.topic,
          date: liveClass.scheduled_date,
        });

        await Promise.all([
          entities.SystemNotification.create({
            title: "Missed Online Class",
            message,
            target_email: student.parentEmail,
            audience: "parents",
            channel: "in_app",
            status: "published",
            created_by: createdBy,
            live_class_id: liveClass.id,
            subject_id: liveClass.subject_id,
          }),
          entities.ParentCommunicationLog.create({
            teacher_email: createdBy,
            student_name: student.name,
            student_email: student.email,
            parent_email: student.parentEmail,
            message,
            subject_name: liveClass.subject_name || "",
            communication_type: "online_class_absent",
            related_date: liveClass.scheduled_date,
          }),
        ]);
      }
    })
  );

  const refreshedClassAttendance = await entities.ClassAttendance.list("-created_date");
  const summary = summarizeLiveClass({
    liveClass,
    enrollments,
    classAttendance: refreshedClassAttendance,
  });

  const updatedLiveClass = await entities.LiveClass.update(liveClass.id, {
    status: "completed",
    completed_at: completedAt,
    recording_url: normalizedRecordingUrl,
    present_count: summary.present,
    late_count: summary.late,
    absent_count: summary.absent,
    attendance_rate: summary.attendanceRate,
  });

  if (normalizedRecordingUrl) {
    await publishLiveClassNotification({
      liveClass: { ...liveClass, recording_url: normalizedRecordingUrl },
      title: `Recording ready: ${liveClass.subject_name || "Class"}`,
      message: buildRecordingMessage({ ...liveClass, recording_url: normalizedRecordingUrl }),
      createdBy,
      fallbackStudents: roster,
    });
  }

  return updatedLiveClass;
}

export async function ensureLiveClassStarted(liveClass, createdBy = "") {
  if (String(liveClass.status || "").toLowerCase() === "live") {
    return liveClass;
  }

  return entities.LiveClass.update(liveClass.id, {
    status: "live",
    live_started_at: new Date().toISOString(),
    started_by: createdBy,
  });
}
