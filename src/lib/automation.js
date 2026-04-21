import { entities, integrations } from "@/api";
import { getUpcomingExamAssignments } from "@/lib/academicIntelligence";
import { resolveParentEmailForStudent } from "@/lib/communication";
import { sendFeeReminder } from "@/lib/fees";
import { ensureLiveClassReminders, finalizeLiveClass } from "@/lib/liveClassActions";
import { getLiveClassRuntimeStatus, isReminderDue } from "@/lib/liveClasses";
import { normalizeId } from "@/lib/portalData";

function lower(value) {
  return String(value || "").trim().toLowerCase();
}

function parseDate(value) {
  const parsed = new Date(value || "");
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function differenceInDays(dateA, dateB) {
  const utcA = Date.UTC(dateA.getFullYear(), dateA.getMonth(), dateA.getDate());
  const utcB = Date.UTC(dateB.getFullYear(), dateB.getMonth(), dateB.getDate());
  return Math.round((utcA - utcB) / (1000 * 60 * 60 * 24));
}

function formatCurrency(value, currency = "INR") {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: 2,
    }).format(Number(value) || 0);
  } catch {
    return `${currency || "INR"} ${Number(value || 0).toFixed(2)}`;
  }
}

function firstValue(record = {}, fields = []) {
  for (const field of fields) {
    const value = String(record?.[field] || "").trim();
    if (value) {
      return value;
    }
  }

  return "";
}

function sameDay(left, right) {
  const leftDate = parseDate(left);
  const rightDate = parseDate(right);
  if (!leftDate || !rightDate) {
    return false;
  }

  return leftDate.toISOString().slice(0, 10) === rightDate.toISOString().slice(0, 10);
}

function uniqueBy(values = [], getKey) {
  const seen = new Set();
  return values.filter((value) => {
    const key = getKey(value);
    if (!key || seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function isExamLikeAssignment(assignment = {}) {
  const assessmentType = lower(assignment.assessment_type);
  const title = lower(assignment.title);
  return (
    ["exam", "midterm", "final", "test", "quiz"].includes(assessmentType) ||
    title.includes("exam") ||
    title.includes("midterm") ||
    title.includes("final") ||
    title.includes("test")
  );
}

function getDueSoonAssignments(assignments = [], today = new Date(), windowDays = 3) {
  return assignments
    .map((assignment) => {
      const dueDate = parseDate(assignment?.due_date);
      if (!dueDate) {
        return null;
      }

      const daysUntil = differenceInDays(dueDate, today);
      if (daysUntil < 0 || daysUntil > windowDays || isExamLikeAssignment(assignment)) {
        return null;
      }

      return {
        ...assignment,
        dueDate,
        daysUntil,
      };
    })
    .filter(Boolean)
    .sort((left, right) => left.dueDate - right.dueDate);
}

function buildAssignmentReminderMessage({ assignment = {}, kind = "assignment" }) {
  return `${assignment.title || "School work"} is due on ${assignment.due_date || "the scheduled date"}. Please review and submit it in EduTrackX before the deadline.`;
}

function buildAssignmentReminderTitle(kind = "assignment") {
  return kind === "exam" ? "Upcoming Exam Reminder" : "Assignment Due Reminder";
}

function buildFeeReminderMessage(invoice = {}) {
  const balance = formatCurrency(invoice.balance_due ?? Number(invoice.amount_due || 0) - Number(invoice.amount_paid || 0), invoice.currency);
  const dueDate = invoice.due_date || "the due date";
  return `${invoice.title || "Fee"} payment is due on ${dueDate}. Remaining balance: ${balance}.`;
}

export function getLiveClassAutomationTargets({ liveClasses = [], now = new Date() }) {
  const reminderTargets = liveClasses.filter((liveClass) => isReminderDue(liveClass, now));
  const endedClasses = liveClasses.filter((liveClass) => {
    const runtimeStatus = getLiveClassRuntimeStatus(liveClass, now);
    return runtimeStatus === "ended" && String(liveClass.status || "").toLowerCase() !== "completed";
  });

  return {
    reminderTargets,
    endedClasses,
  };
}

function shouldSendFeeReminder(invoice = {}, now = new Date()) {
  const balanceDue = Number(invoice.balance_due ?? Number(invoice.amount_due || 0) - Number(invoice.amount_paid || 0));
  if (balanceDue <= 0) {
    return false;
  }

  const dueDate = parseDate(invoice.due_date);
  if (!dueDate) {
    return false;
  }

  const daysUntilDue = differenceInDays(dueDate, now);
  const lastReminderAt = parseDate(invoice.last_reminder_at);
  const daysSinceReminder = lastReminderAt ? differenceInDays(now, lastReminderAt) : null;
  const dueWindow = daysUntilDue <= 5;
  const reminderLimit = Number(invoice.reminder_count || 0) < 6;
  const cooldownPassed = !lastReminderAt || daysSinceReminder >= 3;

  return dueWindow && reminderLimit && cooldownPassed;
}

export function getFeeReminderCandidates({ invoices = [], now = new Date() }) {
  return invoices.filter((invoice) => shouldSendFeeReminder(invoice, now));
}

function hasRecentDeliveryLog({
  deliveryLogs = [],
  sourceType,
  sourceId,
  audience,
  channel,
  targetEmail = "",
  targetPhone = "",
  onOrAfter = null,
}) {
  const sourceIdKey = normalizeId(sourceId);
  const audienceKey = lower(audience);
  const channelKey = lower(channel);
  const emailKey = lower(targetEmail);
  const phoneKey = String(targetPhone || "").trim();

  return deliveryLogs.some((log) => {
    if (lower(log.source_type) !== lower(sourceType)) return false;
    if (normalizeId(log.source_id) !== sourceIdKey) return false;
    if (lower(log.audience) !== audienceKey) return false;
    if (lower(log.channel) !== channelKey) return false;
    if (emailKey && lower(log.target_email) !== emailKey) return false;
    if (phoneKey && String(log.target_phone || "").trim() !== phoneKey) return false;
    if (onOrAfter && !sameDay(log.created_date || log.updated_date || "", onOrAfter)) return false;
    return true;
  });
}

function collectAssignmentReminderAssignments({ assignments = [], type = "all", now = new Date() }) {
  const dueSoonAssignments = getDueSoonAssignments(assignments, now, 3);
  const examAssignments = getUpcomingExamAssignments(assignments, now);

  if (type === "assignment") {
    return dueSoonAssignments;
  }

  if (type === "exam") {
    return examAssignments;
  }

  const merged = new Map();
  dueSoonAssignments.forEach((assignment) => {
    merged.set(normalizeId(assignment.id), { assignment, kind: "assignment" });
  });
  examAssignments.forEach((assignment) => {
    const key = normalizeId(assignment.id);
    const existing = merged.get(key);
    if (!existing || existing.kind !== "exam") {
      merged.set(key, { assignment, kind: "exam" });
    }
  });

  return [...merged.values()].map((entry) => ({
    ...entry.assignment,
    reminder_kind: entry.kind,
  }));
}

export function getAssignmentReminderCandidates({ assignments = [], type = "all", now = new Date() }) {
  return collectAssignmentReminderAssignments({ assignments, type, now });
}

function buildAssignmentReminderJobs({
  assignments = [],
  enrollments = [],
  type = "all",
  now = new Date(),
}) {
  const scopedAssignments = collectAssignmentReminderAssignments({ assignments, type, now });
  const jobs = [];

  scopedAssignments.forEach((assignment) => {
    const reminderKind = String(assignment.reminder_kind || (isExamLikeAssignment(assignment) ? "exam" : "assignment")).toLowerCase();

    enrollments
      .filter(
        (enrollment) =>
          String(enrollment.status || "").toLowerCase() !== "dropped" &&
          normalizeId(enrollment.subject_id) === normalizeId(assignment.subject_id)
      )
      .forEach((enrollment) => {
        const studentEmail = String(enrollment.student_email || enrollment.studentEmail || enrollment.created_by || "").trim().toLowerCase();
        if (!studentEmail) {
          return;
        }

        jobs.push({
          assignment,
          kind: reminderKind,
          studentEmail,
          studentName:
            String(enrollment.student_name || enrollment.studentName || enrollment.full_name || studentEmail.split("@")[0] || "Student").trim(),
          studentKey: String(enrollment.student_id || enrollment.studentId || enrollment.created_by_id || enrollment.id || "").trim(),
          parentEmail: resolveParentEmailForStudent(
            {
              studentEmail,
              studentKey: enrollment.student_id || enrollment.studentId || enrollment.created_by_id || enrollment.id || "",
            },
            enrollments
          ),
          parentPhone: firstValue(enrollment, [
            "parent_phone",
            "parentPhone",
            "parent_mobile",
            "parentMobile",
            "guardian_phone",
            "guardianPhone",
          ]),
        });
      });
  });

  return uniqueBy(jobs, (job) => `${normalizeId(job.assignment.id)}:${lower(job.studentEmail)}`);
}

export async function runLiveClassAutomation({
  liveClasses = [],
  enrollments = [],
  classAttendance = [],
  createdBy = "",
  now = new Date(),
}) {
  const { reminderTargets, endedClasses } = getLiveClassAutomationTargets({
    liveClasses,
    now,
  });

  if (reminderTargets.length > 0) {
    await ensureLiveClassReminders({
      liveClasses: reminderTargets,
      enrollments,
      createdBy,
      now,
    });
  }

  for (const liveClass of endedClasses) {
    await finalizeLiveClass({
      liveClass,
      enrollments,
      classAttendance,
      createdBy,
      recordingUrl: String(liveClass.recording_url || "").trim(),
    });
  }

  return {
    remindersSent: reminderTargets.length,
    finalizedCount: endedClasses.length,
  };
}

export async function runAssignmentReminderAutomation({
  assignments = [],
  enrollments = [],
  deliveryLogs = [],
  createdBy = "",
  type = "all",
  now = new Date(),
}) {
  const candidates = getAssignmentReminderCandidates({
    assignments,
    type,
    now,
  });
  const jobs = buildAssignmentReminderJobs({
    assignments: candidates,
    enrollments,
    type,
    now,
  });

  let studentNotifications = 0;
  let parentNotifications = 0;
  let whatsappDeliveries = 0;

  for (const job of jobs) {
    const title = buildAssignmentReminderTitle(job.kind);
    const message = buildAssignmentReminderMessage({
      assignment: job.assignment,
      kind: job.kind,
    });
    const sourceType = job.kind === "exam" ? "exam_reminder" : "assignment_reminder";
    const sourceId = job.assignment.id;
    const dayKey = now.toISOString().slice(0, 10);

    if (
      !hasRecentDeliveryLog({
        deliveryLogs,
        sourceType,
        sourceId,
        audience: "students",
        channel: "in_app",
        targetEmail: job.studentEmail,
        onOrAfter: dayKey,
      })
    ) {
      const studentNotification = await entities.SystemNotification.create({
        title,
        message,
        target_email: job.studentEmail,
        channel: "in_app",
        audience: "students",
        status: "published",
        created_by: createdBy,
        assignment_id: job.assignment.id,
        subject_id: job.assignment.subject_id,
      });

      await entities.NotificationDeliveryLog.create({
        source_type: sourceType,
        source_id: job.assignment.id,
        notification_id: studentNotification.id,
        channel: "in_app",
        audience: "students",
        estimated_recipients: 1,
        delivery_status: "queued",
        created_by: createdBy,
        student_email: job.studentEmail,
      });
      studentNotifications += 1;
    }

    const parentEmail = String(job.parentEmail || "").trim().toLowerCase();
    const parentPhone = String(job.parentPhone || "").trim();
    let parentNotificationId = "";

    if (parentEmail) {
      if (
        !hasRecentDeliveryLog({
          deliveryLogs,
          sourceType,
          sourceId,
          audience: "parents",
          channel: "in_app",
          targetEmail: parentEmail,
          onOrAfter: dayKey,
        })
      ) {
        const parentNotification = await entities.SystemNotification.create({
          title,
          message,
          target_email: parentEmail,
          channel: "in_app",
          audience: "parents",
          status: "published",
          created_by: createdBy,
          assignment_id: job.assignment.id,
          subject_id: job.assignment.subject_id,
        });
        parentNotificationId = parentNotification.id;
        parentNotifications += 1;

        await entities.NotificationDeliveryLog.create({
          source_type: sourceType,
          source_id: job.assignment.id,
          notification_id: parentNotification.id,
          channel: "in_app",
          audience: "parents",
          estimated_recipients: 1,
          delivery_status: "queued",
          created_by: createdBy,
          student_email: job.studentEmail,
          parent_email: parentEmail,
        });
      }
    }

    if (parentPhone) {
      if (
        !hasRecentDeliveryLog({
          deliveryLogs,
          sourceType,
          sourceId,
          audience: "parents",
          channel: "whatsapp",
          targetPhone: parentPhone,
          onOrAfter: dayKey,
        })
      ) {
        const whatsappResult = await Promise.allSettled([
          integrations.deliverMessage({
            channel: "whatsapp",
            to: parentPhone,
            title,
            message,
          }),
        ]);

        const logStatus =
          whatsappResult[0]?.status === "fulfilled" ? whatsappResult[0].value?.status || "sent" : "failed";

        await entities.NotificationDeliveryLog.create({
          source_type: sourceType,
          source_id: job.assignment.id,
          notification_id: parentNotificationId || "",
          channel: "whatsapp",
          audience: "parents",
          estimated_recipients: 1,
          delivery_status: logStatus,
          created_by: createdBy,
          student_email: job.studentEmail,
          parent_email: parentEmail,
          target_phone: parentPhone,
          provider: whatsappResult[0]?.status === "fulfilled" ? whatsappResult[0].value?.provider || "" : "",
          provider_message_id: whatsappResult[0]?.status === "fulfilled" ? whatsappResult[0].value?.messageId || "" : "",
          error_message:
            whatsappResult[0]?.status === "rejected"
              ? whatsappResult[0].reason?.message || "WhatsApp delivery failed."
              : "",
        });
        whatsappDeliveries += 1;
      }
    }

    if (parentEmail || parentPhone) {
      await entities.ParentCommunicationLog.create({
        teacher_email: createdBy,
        student_name: job.studentName,
        student_email: job.studentEmail,
        parent_email: parentEmail,
        message,
        subject_name: String(job.assignment.subject_name || job.assignment.subjectName || "").trim(),
        communication_type: sourceType,
        related_date: job.assignment.due_date || now.toISOString().slice(0, 10),
      });
    }
  }

  return {
    sentCount: studentNotifications + parentNotifications + whatsappDeliveries,
    studentNotifications,
    parentNotifications,
    whatsappDeliveries,
    jobCount: jobs.length,
  };
}

export async function runFeeReminderAutomation({ invoices = [], createdBy = "", now = new Date() }) {
  const reminderTargets = getFeeReminderCandidates({
    invoices,
    now,
  });

  let sentCount = 0;

  for (const invoice of reminderTargets) {
    const updatedInvoice = await sendFeeReminder(invoice.id, {
      by_email: createdBy,
    });

    const targetEmail = String(updatedInvoice?.parent_email || updatedInvoice?.student_email || invoice.parent_email || invoice.student_email || "").trim().toLowerCase();
    const audience = updatedInvoice?.parent_email || invoice.parent_email ? "parents" : "students";
    const message = buildFeeReminderMessage(updatedInvoice || invoice);

    if (targetEmail) {
      const notification = await entities.SystemNotification.create({
        title: "Fee payment reminder",
        message,
        audience,
        target_email: targetEmail,
        channel: "in_app",
        status: "published",
        created_by: createdBy,
      });

      await entities.NotificationDeliveryLog.create({
        source_type: "fee_reminder",
        source_id: String(invoice.id || ""),
        notification_id: notification.id,
        channel: "in_app",
        audience,
        estimated_recipients: 1,
        delivery_status: "queued",
        created_by: createdBy,
        student_email: String(invoice.student_email || "").trim().toLowerCase(),
        parent_email: String(invoice.parent_email || "").trim().toLowerCase(),
        target_email: targetEmail,
      });
    }

    if (String(updatedInvoice?.parent_email || invoice.parent_email || "").trim()) {
      await entities.ParentCommunicationLog.create({
        teacher_email: createdBy,
        student_name: String(updatedInvoice?.student_name || invoice.student_name || "").trim(),
        student_email: String(updatedInvoice?.student_email || invoice.student_email || "").trim().toLowerCase(),
        parent_email: String(updatedInvoice?.parent_email || invoice.parent_email || "").trim().toLowerCase(),
        message,
        subject_name: String(updatedInvoice?.class_name || invoice.class_name || "").trim(),
        communication_type: "fee_reminder",
        related_date: String(updatedInvoice?.due_date || invoice.due_date || "").trim(),
      });
    }

    sentCount += 1;
  }

  return {
    sentCount,
    reminderTargets: reminderTargets.length,
  };
}

export async function runSchoolAutomationSuite({
  liveClasses = [],
  assignments = [],
  invoices = [],
  enrollments = [],
  classAttendance = [],
  deliveryLogs = [],
  createdBy = "",
  now = new Date(),
  runFees = true,
} = {}) {
  const liveClassTargets = getLiveClassAutomationTargets({
    liveClasses,
    now,
  });
  const assignmentTargets = getAssignmentReminderCandidates({
    assignments,
    type: "all",
    now,
  });
  const feeTargets = runFees
    ? getFeeReminderCandidates({
        invoices,
        now,
      })
    : [];

  const results = {
    liveClasses: {
      remindersSent: 0,
      finalizedCount: 0,
    },
    assignments: {
      sentCount: 0,
      studentNotifications: 0,
      parentNotifications: 0,
      whatsappDeliveries: 0,
      jobCount: 0,
    },
    fees: {
      sentCount: 0,
      reminderTargets: 0,
    },
  };

  if (liveClassTargets.reminderTargets.length > 0 || liveClassTargets.endedClasses.length > 0) {
    results.liveClasses = await runLiveClassAutomation({
      liveClasses,
      enrollments,
      classAttendance,
      createdBy,
      now,
    });
  }

  if (assignmentTargets.length > 0) {
    results.assignments = await runAssignmentReminderAutomation({
      assignments,
      enrollments,
      deliveryLogs,
      createdBy,
      type: "all",
      now,
    });
  }

  if (feeTargets.length > 0) {
    results.fees = await runFeeReminderAutomation({
      invoices,
      createdBy,
      now,
    });
  }

  return {
    ...results,
    targets: {
      liveClasses: liveClassTargets,
      assignments: assignmentTargets,
      fees: feeTargets,
    },
    totals: {
      actions:
        Number(results.liveClasses.remindersSent || 0) +
        Number(results.liveClasses.finalizedCount || 0) +
        Number(results.assignments.sentCount || 0) +
        Number(results.fees.sentCount || 0),
      remindersSent:
        Number(results.liveClasses.remindersSent || 0) +
        Number(results.assignments.sentCount || 0) +
        Number(results.fees.sentCount || 0),
      finalizedClasses: Number(results.liveClasses.finalizedCount || 0),
    },
  };
}
