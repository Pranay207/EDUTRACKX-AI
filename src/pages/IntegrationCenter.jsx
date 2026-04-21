import React, { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BellRing,
  Building2,
  Cloud,
  DatabaseZap,
  Fingerprint,
  Mail,
  MessageSquareShare,
  QrCode,
  ShieldCheck,
  Smartphone,
  UserRoundCheck,
  Wifi,
} from "lucide-react";
import { entities, integrations, storage } from "@/api";
import { useAuth } from "@/lib/AuthContext";
import { useAcademicEntities, buildClassSectionOverview, filterTeacherSubjects, normalizeId } from "@/lib/portalData";
import { getUpcomingExamAssignments } from "@/lib/academicIntelligence";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { listFeeInvoices } from "@/lib/fees";
import {
  getAssignmentReminderCandidates,
  getFeeReminderCandidates,
  getLiveClassAutomationTargets,
  runAssignmentReminderAutomation,
  runFeeReminderAutomation,
  runLiveClassAutomation,
  runSchoolAutomationSuite,
} from "@/lib/automation";
import { filterLiveClassesForRole } from "@/lib/liveClasses";

const INTEGRATION_BLUEPRINT = [
  {
    key: "erp_sis",
    title: "ERP / SIS Sync",
    icon: Building2,
    summary: "Sync students, teachers, classes, sections, roll numbers, and admissions into EduTrackX.",
    communicationDependency: "This becomes the source of truth for recipient lists and class-section targeting.",
  },
  {
    key: "whatsapp",
    title: "WhatsApp Business",
    icon: MessageSquareShare,
    summary: "Send attendance alerts, assignment reminders, exam notices, and urgent school updates to parents.",
    communicationDependency: "Best primary channel for parent communication and high-read alerts.",
  },
  {
    key: "google_login",
    title: "Google Login",
    icon: UserRoundCheck,
    summary: "Enable faster sign-in for teachers, parents, and admin users with managed school accounts.",
    communicationDependency: "Reduces login friction and improves message delivery ownership accuracy.",
  },
  {
    key: "cloud_storage",
    title: "Cloud Storage",
    icon: Cloud,
    summary: "Store study materials, assignment files, reports, circular PDFs, and evidence images securely.",
    communicationDependency: "Supports attachment delivery for reports, circulars, and shared classroom resources.",
  },
  {
    key: "attendance_capture",
    title: "QR / Biometric Attendance",
    icon: Fingerprint,
    summary: "Capture real attendance from QR scans or biometric devices and sync it into class dashboards.",
    communicationDependency: "Triggers same-day absence alerts and attendance exception workflows.",
  },
];

const TEMPLATE_LIBRARY = [
  { id: "attendance_alert", title: "Attendance Alert", body: "Your child was marked absent today. Please contact the school if this was recorded in error." },
  { id: "assignment_reminder", title: "Assignment Reminder", body: "A due assignment is still pending. Please review the portal and submit before the deadline." },
  { id: "exam_notice", title: "Exam Notice", body: "An upcoming exam is scheduled soon. Please review the timetable and revision plan in EduTrackX." },
  { id: "school_notice", title: "School Notice", body: "A new school circular has been published. Please review the latest update in the parent portal." },
];

const AUDIENCE_OPTIONS = [
  { value: "parents", label: "Parents" },
  { value: "students", label: "Students" },
  { value: "teachers", label: "Teachers" },
  { value: "class_section", label: "Class / Section" },
  { value: "all", label: "All Users" },
];

const CHANNEL_OPTIONS = [
  { value: "in_app", label: "In-app" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "email", label: "Email" },
  { value: "sms", label: "SMS" },
];

const STATUS_STYLES = {
  planned: "bg-amber-100 text-amber-700",
  active: "bg-emerald-100 text-emerald-700",
  blocked: "bg-red-100 text-red-700",
  queued: "bg-blue-100 text-blue-700",
  scheduled: "bg-indigo-100 text-indigo-700",
  processing: "bg-sky-100 text-sky-700",
  sent: "bg-emerald-100 text-emerald-700",
  delivered: "bg-emerald-100 text-emerald-700",
  failed: "bg-red-100 text-red-700",
  partial_failed: "bg-orange-100 text-orange-700",
};

function formatStatusLabel(status) {
  return String(status || "planned")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (match) => match.toUpperCase());
}

function estimateAudienceSize({ audience, className, sectionName, classSections, enrollmentCount, subjectCount }) {
  if (audience === "all") {
    return enrollmentCount;
  }

  if (audience === "teachers") {
    return subjectCount;
  }

  if (audience === "class_section") {
    return classSections
      .filter((entry) => (!className || entry.className === className) && (!sectionName || entry.sectionName === sectionName))
      .reduce((sum, entry) => sum + entry.students, 0);
  }

  return enrollmentCount;
}

function lower(value) {
  return String(value || "").trim().toLowerCase();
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

function getSubjectForEnrollment(enrollment, subjectMap) {
  return subjectMap.get(normalizeId(enrollment.subject_id || enrollment.subjectId)) || {};
}

function getEnrollmentClassName(enrollment, subjectMap) {
  const subject = getSubjectForEnrollment(enrollment, subjectMap);
  return enrollment.class_name || enrollment.className || subject.class_name || subject.className || "";
}

function getEnrollmentSectionName(enrollment, subjectMap) {
  const subject = getSubjectForEnrollment(enrollment, subjectMap);
  return enrollment.section_name || enrollment.sectionName || subject.section_name || subject.sectionName || "";
}

function enrollmentMatchesScope(enrollment, subjectMap, className, sectionName) {
  const resolvedClass = getEnrollmentClassName(enrollment, subjectMap);
  const resolvedSection = getEnrollmentSectionName(enrollment, subjectMap);
  return (!className || resolvedClass === className) && (!sectionName || resolvedSection === sectionName);
}

function getDeliveryTargetForEnrollment(enrollment, channel, audience) {
  const parentPhone = firstValue(enrollment, [
    "parent_phone",
    "parentPhone",
    "parent_mobile",
    "parentMobile",
    "guardian_phone",
    "guardianPhone",
  ]);
  const studentPhone = firstValue(enrollment, ["student_phone", "studentPhone", "phone", "phone_number", "mobile", "contact"]);
  const parentEmail = firstValue(enrollment, ["parent_email", "parentEmail", "guardian_email", "guardianEmail"]);
  const studentEmail = firstValue(enrollment, ["student_email", "studentEmail", "created_by", "email"]);
  const studentName = firstValue(enrollment, ["student_name", "studentName", "full_name", "name"]) || studentEmail.split("@")[0];
  const sendToParent = audience === "parents" || (audience === "class_section" && Boolean(parentPhone || parentEmail));

  if (channel === "email") {
    return {
      to: sendToParent ? parentEmail : studentEmail,
      target_email: sendToParent ? parentEmail : studentEmail,
      parent_email: parentEmail,
      student_email: studentEmail,
      student_name: studentName,
    };
  }

  if (channel === "whatsapp" || channel === "sms") {
    return {
      to: sendToParent ? parentPhone : studentPhone,
      target_phone: sendToParent ? parentPhone : studentPhone,
      parent_phone: parentPhone,
      parent_email: parentEmail,
      student_email: studentEmail,
      student_name: studentName,
    };
  }

  return {
    to: "",
    student_email: studentEmail,
    parent_email: parentEmail,
    student_name: studentName,
  };
}

function getDeliveryTargetForTeacher(subject, channel) {
  const teacherEmail = firstValue(subject, ["teacher_email", "teacherEmail", "email", "created_by"]);
  const teacherPhone = firstValue(subject, ["teacher_phone", "teacherPhone", "phone", "phone_number", "mobile"]);
  const teacherName = firstValue(subject, ["teacher", "teacher_name", "teacherName", "name"]) || teacherEmail.split("@")[0];

  return {
    to: channel === "email" ? teacherEmail : teacherPhone,
    target_email: teacherEmail,
    target_phone: teacherPhone,
    teacher_name: teacherName,
  };
}

function buildDeliveryRecipients({ audience, channel, className, sectionName, enrollments, subjects }) {
  const normalizedChannel = String(channel || "in_app").toLowerCase();
  if (normalizedChannel === "in_app") {
    return [];
  }

  const subjectMap = new Map(subjects.map((subject) => [normalizeId(subject.id), subject]));

  if (audience === "teachers") {
    return uniqueBy(
      subjects
        .map((subject) => getDeliveryTargetForTeacher(subject, normalizedChannel))
        .filter((recipient) => recipient.to),
      (recipient) => lower(recipient.to)
    );
  }

  const scopedRows = enrollments.filter(
    (enrollment) =>
      String(enrollment.status || "").toLowerCase() !== "dropped" &&
      enrollmentMatchesScope(enrollment, subjectMap, className, sectionName)
  );
  const targetAudience = audience === "all" ? "students" : audience;

  return uniqueBy(
    scopedRows
      .map((enrollment) => getDeliveryTargetForEnrollment(enrollment, normalizedChannel, targetAudience))
      .filter((recipient) => recipient.to),
    (recipient) => lower(recipient.to)
  );
}

async function createDeliveryLogs({ recipients, results, fallbackStatus, logBase }) {
  if (!recipients.length) {
    await entities.NotificationDeliveryLog.create({
      ...logBase,
      estimated_recipients: 0,
      delivery_status: fallbackStatus || "failed",
      error_message: "No reachable recipient contact was found for this channel.",
    });
    return {
      sentCount: 0,
      failedCount: 1,
      status: "failed",
    };
  }

  let sentCount = 0;
  let failedCount = 0;

  await Promise.all(
    results.map(async (result, index) => {
      const recipient = recipients[index];
      const fulfilled = result.status === "fulfilled";
      const value = fulfilled ? result.value : {};
      const deliveryStatus = fulfilled ? value.status || "sent" : "failed";

      if (deliveryStatus === "failed") {
        failedCount += 1;
      } else {
        sentCount += 1;
      }

      await entities.NotificationDeliveryLog.create({
        ...logBase,
        estimated_recipients: 1,
        delivery_status: deliveryStatus,
        target_email: recipient.target_email || "",
        target_phone: recipient.target_phone || "",
        student_email: recipient.student_email || "",
        parent_email: recipient.parent_email || "",
        provider: value.provider || "",
        provider_message_id: value.messageId || "",
        error_message: fulfilled ? "" : result.reason?.message || "Delivery failed.",
      });
    })
  );

  return {
    sentCount,
    failedCount,
    status: failedCount > 0 && sentCount > 0 ? "partial_failed" : failedCount > 0 ? "failed" : "sent",
  };
}

async function deliverExternalRecipients({ payload, recipients, logBase }) {
  if (payload.scheduled_for) {
    await entities.NotificationDeliveryLog.create({
      ...logBase,
      estimated_recipients: recipients.length || payload.estimated_recipients || 0,
      delivery_status: "scheduled",
    });
    return {
      sentCount: 0,
      failedCount: 0,
      status: "scheduled",
    };
  }

  if (payload.channel === "in_app") {
    await entities.NotificationDeliveryLog.create({
      ...logBase,
      estimated_recipients: payload.estimated_recipients || 0,
      delivery_status: "queued",
    });
    return {
      sentCount: 0,
      failedCount: 0,
      status: "queued",
    };
  }

  const results = await Promise.allSettled(
    recipients.map((recipient) =>
      integrations.deliverMessage({
        channel: payload.channel,
        to: recipient.to,
        title: payload.title,
        message: payload.message || payload.body,
      })
    )
  );

  return createDeliveryLogs({
    recipients,
    results,
    fallbackStatus: "failed",
    logBase,
  });
}

export default function IntegrationCenter() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { subjects, enrollments, assignments } = useAcademicEntities();
  const [selectedTemplateId, setSelectedTemplateId] = useState(TEMPLATE_LIBRARY[0].id);
  const [campaignForm, setCampaignForm] = useState({
    title: "Attendance Alert",
    body: TEMPLATE_LIBRARY[0].body,
    audience: "parents",
    channel: "whatsapp",
    class_name: "",
    section_name: "",
    scheduled_for: "",
  });
  const [announcementForm, setAnnouncementForm] = useState({
    title: "",
    body: "",
    channel: "in_app",
  });
  const [erpImportText, setErpImportText] = useState("");
  const [erpImportMessage, setErpImportMessage] = useState("");
  const [attachmentMessage, setAttachmentMessage] = useState("");
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [automationNow, setAutomationNow] = useState(() => new Date());
  const [automationMessage, setAutomationMessage] = useState("");

  const role = String(user?.role || "student").toLowerCase();
  const teacherScopedSubjects = role === "teacher" ? filterTeacherSubjects(subjects, user) : subjects;
  const subjectIds = new Set(teacherScopedSubjects.map((subject) => normalizeId(subject.id)));
  const scopedEnrollments =
    role === "teacher"
      ? enrollments.filter(
          (enrollment) => subjectIds.has(normalizeId(enrollment.subject_id)) && String(enrollment.status || "").toLowerCase() !== "dropped"
        )
      : enrollments.filter((enrollment) => String(enrollment.status || "").toLowerCase() !== "dropped");
  const classSections = useMemo(
    () => buildClassSectionOverview({ subjects: teacherScopedSubjects, enrollments: scopedEnrollments }),
    [scopedEnrollments, teacherScopedSubjects]
  );

  useEffect(() => {
    const tick = () => setAutomationNow(new Date());
    const intervalId = window.setInterval(tick, 60 * 1000);
    window.addEventListener("focus", tick);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", tick);
    };
  }, []);

  const { data: integrationConfigs = [] } = useQuery({
    queryKey: ["integration-configs"],
    queryFn: () => entities.IntegrationConfig.list(),
    initialData: [],
  });

  const { data: campaigns = [] } = useQuery({
    queryKey: ["communication-campaigns"],
    queryFn: () => entities.CommunicationCampaign.list("-created_date"),
    initialData: [],
  });

  const { data: announcements = [] } = useQuery({
    queryKey: ["system-announcements"],
    queryFn: () => entities.SystemAnnouncement.list("-created_date"),
    initialData: [],
  });

  const { data: deliveryLogs = [] } = useQuery({
    queryKey: ["notification-delivery-log"],
    queryFn: () => entities.NotificationDeliveryLog.list("-created_date"),
    initialData: [],
  });

  const { data: liveClasses = [] } = useQuery({
    queryKey: ["live-classes"],
    queryFn: () => entities.LiveClass.list("-created_date"),
    initialData: [],
    enabled: Boolean(user) && (role === "teacher" || role === "admin"),
  });

  const { data: classAttendance = [] } = useQuery({
    queryKey: ["class-attendance"],
    queryFn: () => entities.ClassAttendance.list("-created_date"),
    initialData: [],
    enabled: Boolean(user) && (role === "teacher" || role === "admin"),
  });

  const { data: feeInvoices = [] } = useQuery({
    queryKey: ["fee-invoices"],
    queryFn: listFeeInvoices,
    initialData: [],
    enabled: Boolean(user) && role === "admin",
  });

  const { data: providerStatus = {} } = useQuery({
    queryKey: ["integration-provider-status"],
    queryFn: () => integrations.getIntegrationStatus(),
    retry: false,
    staleTime: 60 * 1000,
    initialData: {},
  });

  const configMap = useMemo(
    () => new Map(integrationConfigs.map((config) => [String(config.integration_key || ""), config])),
    [integrationConfigs]
  );
  const providerMap = {
    erp_sis: providerStatus.erpSis,
    whatsapp: providerStatus.whatsapp,
    cloud_storage: { enabled: true, configured: true, provider: "supabase_storage" },
    google_login: {
      enabled: String(import.meta.env.VITE_ENABLE_GOOGLE_AUTH || "false").toLowerCase() === "true",
      configured: String(import.meta.env.VITE_ENABLE_GOOGLE_AUTH || "false").toLowerCase() === "true",
      provider: "supabase_google_oauth",
    },
    attendance_capture: providerStatus.biometric,
  };

  const integrationCards = INTEGRATION_BLUEPRINT.map((item) => {
    const config = configMap.get(item.key);
    const provider = providerMap[item.key] || {};
    return {
      ...item,
      id: config?.id || null,
      status: config?.status || "planned",
      notes: config?.notes || "",
      owner: config?.owner || "Operations",
      provider,
    };
  });

  const saveIntegrationMutation = useMutation({
    mutationFn: async ({ id, integration_key, status, notes, title }) => {
      const payload = {
        integration_key,
        title,
        status,
        notes,
        owner: user?.email || user?.full_name || "operations",
      };

      if (id) {
        return entities.IntegrationConfig.update(id, payload);
      }

      return entities.IntegrationConfig.create(payload);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["integration-configs"] }),
  });

  const sendCampaignMutation = useMutation({
    mutationFn: async (payload) => {
      const campaign = await entities.CommunicationCampaign.create(payload);
      const notification = await entities.SystemNotification.create({
        title: payload.title,
        message: payload.message,
        audience: payload.audience,
        class_name: payload.class_name || "",
        section_name: payload.section_name || "",
        channel: payload.channel,
        status: payload.scheduled_for ? "scheduled" : "published",
        campaign_id: campaign.id,
        created_by: payload.created_by,
      });

      const recipients = buildDeliveryRecipients({
        audience: payload.audience,
        channel: payload.channel,
        className: payload.class_name,
        sectionName: payload.section_name,
        enrollments: scopedEnrollments,
        subjects: teacherScopedSubjects,
      });
      const deliverySummary = await deliverExternalRecipients({
        payload,
        recipients,
        logBase: {
          source_type: "campaign",
          source_id: campaign.id,
          notification_id: notification.id,
          channel: payload.channel,
          audience: payload.audience,
          created_by: payload.created_by,
        },
      });

      await entities.CommunicationCampaign.update(campaign.id, {
        delivery_status: deliverySummary.status,
        delivered_count: deliverySummary.sentCount,
        failed_count: deliverySummary.failedCount,
      });

      return campaign;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["communication-campaigns"] });
      queryClient.invalidateQueries({ queryKey: ["system-notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notification-delivery-log"] });
      setCampaignForm((current) => ({
        ...current,
        scheduled_for: "",
      }));
    },
  });

  const publishAnnouncementMutation = useMutation({
    mutationFn: async (payload) => {
      const announcement = await entities.SystemAnnouncement.create(payload);
      const notification = await entities.SystemNotification.create({
        title: payload.title,
        message: payload.body,
        audience: "all",
        channel: payload.channel,
        status: "published",
        announcement_id: announcement.id,
        created_by: payload.created_by,
      });

      const recipients = buildDeliveryRecipients({
        audience: "all",
        channel: payload.channel,
        className: "",
        sectionName: "",
        enrollments: scopedEnrollments,
        subjects: teacherScopedSubjects,
      });
      const deliverySummary = await deliverExternalRecipients({
        payload: {
          ...payload,
          message: payload.body,
          audience: "all",
          estimated_recipients: scopedEnrollments.length,
        },
        recipients,
        logBase: {
          source_type: "announcement",
          source_id: announcement.id,
          notification_id: notification.id,
          channel: payload.channel,
          audience: "all",
          created_by: payload.created_by,
        },
      });

      await entities.SystemAnnouncement.update(announcement.id, {
        delivery_status: deliverySummary.status,
        delivered_count: deliverySummary.sentCount,
        failed_count: deliverySummary.failedCount,
      });

      return announcement;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["system-announcements"] });
      queryClient.invalidateQueries({ queryKey: ["system-notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notification-delivery-log"] });
      setAnnouncementForm({ title: "", body: "", channel: "in_app" });
    },
  });

  const liveClassAutomationMutation = useMutation({
    mutationFn: async () =>
      runLiveClassAutomation({
        liveClasses: scopedLiveClasses,
        enrollments: scopedEnrollments,
        classAttendance,
        createdBy: user?.email || "",
        now: automationNow,
      }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["live-classes"] });
      queryClient.invalidateQueries({ queryKey: ["class-attendance"] });
      queryClient.invalidateQueries({ queryKey: ["attendance"] });
      queryClient.invalidateQueries({ queryKey: ["system-notifications"] });
      queryClient.invalidateQueries({ queryKey: ["parent-communication-log"] });
      queryClient.invalidateQueries({ queryKey: ["study-materials"] });
      setAutomationMessage(
        `Live class sweep processed ${result.remindersSent} reminder${result.remindersSent === 1 ? "" : "s"} and finalized ${result.finalizedCount} class${result.finalizedCount === 1 ? "" : "es"}.`
      );
    },
    onError: (error) => setAutomationMessage(error?.message || "Live class automation could not run."),
  });

  const assignmentAutomationMutation = useMutation({
    mutationFn: async ({ type = "all" } = {}) =>
      runAssignmentReminderAutomation({
        assignments: scopedAssignments,
        enrollments: scopedEnrollments,
        deliveryLogs,
        createdBy: user?.email || "",
        type,
        now: automationNow,
      }),
    onSuccess: (result, variables) => {
      queryClient.invalidateQueries({ queryKey: ["system-notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notification-delivery-log"] });
      queryClient.invalidateQueries({ queryKey: ["parent-communication-log"] });
      const label = variables?.type === "exam" ? "exam" : variables?.type === "assignment" ? "assignment" : "assignment and exam";
      setAutomationMessage(
        `${label.charAt(0).toUpperCase() + label.slice(1)} reminders sent for ${result.jobCount} target${result.jobCount === 1 ? "" : "s"}`
      );
    },
    onError: (error) => setAutomationMessage(error?.message || "Assignment automation could not run."),
  });

  const feeAutomationMutation = useMutation({
    mutationFn: async () =>
      runFeeReminderAutomation({
        invoices: feeInvoices,
        createdBy: user?.email || "",
        now: automationNow,
      }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["fee-invoices"] });
      queryClient.invalidateQueries({ queryKey: ["system-notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notification-delivery-log"] });
      queryClient.invalidateQueries({ queryKey: ["parent-communication-log"] });
      setAutomationMessage(
        `Fee reminders sent for ${result.reminderTargets} invoice${result.reminderTargets === 1 ? "" : "s"}.`
      );
    },
    onError: (error) => setAutomationMessage(error?.message || "Fee reminder automation could not run."),
  });

  const fullAutomationMutation = useMutation({
    mutationFn: async () =>
      runSchoolAutomationSuite({
        liveClasses: scopedLiveClasses,
        assignments: scopedAssignments,
        invoices: feeInvoices,
        enrollments: scopedEnrollments,
        classAttendance,
        deliveryLogs,
        createdBy: user?.email || "",
        now: automationNow,
        runFees: role === "admin",
      }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["live-classes"] });
      queryClient.invalidateQueries({ queryKey: ["class-attendance"] });
      queryClient.invalidateQueries({ queryKey: ["attendance"] });
      queryClient.invalidateQueries({ queryKey: ["system-notifications"] });
      queryClient.invalidateQueries({ queryKey: ["parent-communication-log"] });
      queryClient.invalidateQueries({ queryKey: ["study-materials"] });
      queryClient.invalidateQueries({ queryKey: ["notification-delivery-log"] });
      queryClient.invalidateQueries({ queryKey: ["fee-invoices"] });
      setAutomationMessage(
        `Automation sweep complete: ${result.totals.actions} action${result.totals.actions === 1 ? "" : "s"} across live classes${role === "admin" ? ", reminders, and fees" : " and reminders"}.`
      );
    },
    onError: (error) => setAutomationMessage(error?.message || "School automation sweep could not run."),
  });

  const erpSyncMutation = useMutation({
    mutationFn: async ({ mode = "manual" } = {}) => {
      const parsed = mode === "live" ? null : JSON.parse(erpImportText || "{}");
      const syncResult =
        mode === "live"
          ? await integrations.syncErpSis()
          : await integrations.syncErpSis({
              payload: parsed,
            });
      const studentsPayload = Array.isArray(syncResult.students) ? syncResult.students : [];
      const subjectsPayload = Array.isArray(syncResult.subjects) ? syncResult.subjects : [];

      await entities.IntegrationSyncJob.create({
        integration_type: "erp_sis",
        created_by: user?.email || "",
        status: mode === "live" ? "synced" : "staged",
        source: syncResult.source || mode,
        student_count: studentsPayload.length,
        subject_count: subjectsPayload.length,
        payload_snapshot: JSON.stringify({
          students: studentsPayload.slice(0, 5),
          subjects: subjectsPayload.slice(0, 5),
        }),
      });

      return { ...syncResult, mode, studentCount: studentsPayload.length, subjectCount: subjectsPayload.length };
    },
    onSuccess: (result) => {
      setErpImportMessage(
        result.mode === "live"
          ? `Live ERP/SIS sync completed with ${result.studentCount} students and ${result.subjectCount} subjects.`
          : `ERP/SIS sync staged with ${result.studentCount} students and ${result.subjectCount} subjects.`
      );
      setErpImportText("");
    },
    onError: (error) => {
      setErpImportMessage(error?.message || "ERP/SIS payload could not be staged.");
    },
  });

  const handleAttachmentUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploadingAttachment(true);
    setAttachmentMessage("");

    try {
      const uploaded = await storage.uploadPublicFile(file, {
        bucket: "edutrackx-assets",
        folder: "announcements",
      });

      setAnnouncementForm((current) => ({
        ...current,
        attachment_url: uploaded.publicUrl,
        attachment_name: uploaded.fileName,
      }));
      setAttachmentMessage(`Attached ${uploaded.fileName}`);
    } catch (error) {
      setAttachmentMessage(error?.message || "Attachment upload failed. Ensure the storage bucket exists.");
    } finally {
      setUploadingAttachment(false);
      event.target.value = "";
    }
  };

  const recentCampaigns = campaigns
    .filter((campaign) => (role === "teacher" ? String(campaign.created_by || "").toLowerCase() === String(user?.email || "").toLowerCase() : true))
    .slice(0, 8);
  const recentAnnouncements = announcements.slice(0, 6);
  const recentDeliveryLogs = deliveryLogs
    .filter((entry) => (role === "teacher" ? String(entry.created_by || "").toLowerCase() === String(user?.email || "").toLowerCase() : true))
    .slice(0, 8);
  const scopedAssignments =
    role === "teacher"
      ? assignments.filter((assignment) => subjectIds.has(normalizeId(assignment.subject_id)))
      : assignments;
  const scopedLiveClasses = useMemo(
    () =>
      filterLiveClassesForRole({
        liveClasses,
        role,
        user,
        subjects: teacherScopedSubjects,
        enrollments: scopedEnrollments,
      }),
    [liveClasses, role, scopedEnrollments, teacherScopedSubjects, user]
  );
  const liveClassAutomationTargets = useMemo(
    () =>
      getLiveClassAutomationTargets({
        liveClasses: scopedLiveClasses,
        now: automationNow,
      }),
    [automationNow, scopedLiveClasses]
  );
  const assignmentAutomationTargets = useMemo(
    () =>
      getAssignmentReminderCandidates({
        assignments: scopedAssignments,
        type: "all",
        now: automationNow,
      }),
    [automationNow, scopedAssignments]
  );
  const feeAutomationTargets = useMemo(
    () =>
      role === "admin"
        ? getFeeReminderCandidates({
            invoices: feeInvoices,
            now: automationNow,
          })
        : [],
    [automationNow, feeInvoices, role]
  );
  const dueSoonAssignments = scopedAssignments.filter((assignment) => {
    const dueDate = assignment?.due_date ? new Date(assignment.due_date) : null;
    if (!(dueDate instanceof Date) || Number.isNaN(dueDate.getTime())) return false;
    const diffDays = Math.ceil((dueDate.getTime() - automationNow.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= 3;
  });
  const examAssignments = getUpcomingExamAssignments(scopedAssignments, automationNow);
  const estimatedRecipients = estimateAudienceSize({
    audience: campaignForm.audience,
    className: campaignForm.class_name,
    sectionName: campaignForm.section_name,
    classSections,
    enrollmentCount: scopedEnrollments.length,
    subjectCount: teacherScopedSubjects.length,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="bg-gradient-to-r from-sky-600 to-blue-700 bg-clip-text text-3xl font-bold text-transparent">
          Integration & Communication Center
        </h1>
        <p className="mt-1 text-slate-600">
          Control the production rollout for ERP/SIS sync, WhatsApp, Google login, cloud storage, QR attendance, and all outbound school communication.
        </p>
      </div>

      <Alert className="border-blue-200 bg-blue-50">
        <ShieldCheck className="h-4 w-4 text-blue-600" />
        <AlertTitle>Production Combo</AlertTitle>
        <AlertDescription>
          This hub is designed around your target stack: ERP/SIS + WhatsApp + Google Login + Cloud Storage + QR/Biometric Attendance, with communication workflows layered on top.
        </AlertDescription>
      </Alert>

      <Alert className="border-emerald-200 bg-emerald-50">
        <Fingerprint className="h-4 w-4 text-emerald-700" />
        <AlertTitle className="flex items-center gap-2">
          Trusted Attendance Gateway
          <Badge className={providerStatus.biometric?.enabled ? STATUS_STYLES.active : "bg-slate-100 text-slate-600"}>
            {providerStatus.biometric?.enabled ? "Device Ready" : "Device Setup"}
          </Badge>
        </AlertTitle>
        <AlertDescription>
          QR or biometric devices can post verified capture events to /api/integrations/attendance-capture. The server validates the shared device secret, checks active enrollment, and saves or updates the attendance record when server database access is configured.
        </AlertDescription>
      </Alert>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardContent className="p-6">
            <p className="text-sm text-slate-500">Scoped Classes</p>
            <p className="mt-1 text-3xl font-bold text-slate-900">{classSections.length}</p>
          </CardContent>
        </Card>
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardContent className="p-6">
            <p className="text-sm text-slate-500">Reachable Students</p>
            <p className="mt-1 text-3xl font-bold text-slate-900">{scopedEnrollments.length}</p>
          </CardContent>
        </Card>
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardContent className="p-6">
            <p className="text-sm text-slate-500">Recent Campaigns</p>
            <p className="mt-1 text-3xl font-bold text-slate-900">{recentCampaigns.length}</p>
          </CardContent>
        </Card>
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardContent className="p-6">
            <p className="text-sm text-slate-500">Live Integrations</p>
            <p className="mt-1 text-3xl font-bold text-slate-900">
              {integrationCards.filter((item) => item.status === "active").length}
            </p>
          </CardContent>
        </Card>
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardContent className="p-6">
            <p className="text-sm text-slate-500">Announcements</p>
            <p className="mt-1 text-3xl font-bold text-slate-900">{recentAnnouncements.length}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wifi className="h-5 w-5 text-blue-600" />
              Production Integration Stack
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            {integrationCards.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.key} className="rounded-2xl border border-slate-200 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="rounded-xl bg-slate-100 p-3">
                        <Icon className="h-5 w-5 text-slate-700" />
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900">{item.title}</p>
                        <p className="mt-1 text-sm text-slate-600">{item.summary}</p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <Badge className={STATUS_STYLES[item.status] || STATUS_STYLES.planned}>{formatStatusLabel(item.status)}</Badge>
                      <Badge className={item.provider?.enabled ? STATUS_STYLES.active : "bg-slate-100 text-slate-600"}>
                        {item.provider?.enabled ? "Provider Ready" : "Needs Setup"}
                      </Badge>
                    </div>
                  </div>
                  <p className="mt-3 text-sm text-slate-500">{item.communicationDependency}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {["planned", "active", "blocked"].map((status) => (
                      <Button
                        key={status}
                        size="sm"
                        variant={item.status === status ? "default" : "outline"}
                        onClick={() =>
                          saveIntegrationMutation.mutate({
                            id: item.id,
                            integration_key: item.key,
                            status,
                            notes: item.notes,
                            title: item.title,
                          })
                        }
                        disabled={saveIntegrationMutation.isPending}
                      >
                        {formatStatusLabel(status)}
                      </Button>
                    ))}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Communication Channels</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              ["WhatsApp", "Parent alerts, daily absence, urgent notices", MessageSquareShare, "bg-emerald-100 text-emerald-700", providerStatus.whatsapp?.enabled],
              ["Email", "Formal reports, notices, circulars, receipts", Mail, "bg-blue-100 text-blue-700", providerStatus.email?.enabled],
              ["SMS", "Backup urgent alerts for critical communication", Smartphone, "bg-amber-100 text-amber-700", providerStatus.sms?.enabled],
              ["In-app", "Dashboards, announcements, reminders, status", BellRing, "bg-violet-100 text-violet-700", true],
            ].map(([title, detail, Icon, tone, ready]) => (
              <div key={title} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
                <div className="flex items-center gap-3">
                <div className={`rounded-xl p-3 ${tone}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-semibold text-slate-900">{title}</p>
                  <p className="text-sm text-slate-500">{detail}</p>
                </div>
                </div>
                <Badge className={ready ? STATUS_STYLES.active : "bg-slate-100 text-slate-600"}>
                  {ready ? "Ready" : "Setup"}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquareShare className="h-5 w-5 text-indigo-600" />
              Broadcast Composer
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <div className="space-y-2">
                <Label htmlFor="template">Template</Label>
                <select
                  id="template"
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={selectedTemplateId}
                  onChange={(event) => {
                    const template = TEMPLATE_LIBRARY.find((entry) => entry.id === event.target.value) || TEMPLATE_LIBRARY[0];
                    setSelectedTemplateId(template.id);
                    setCampaignForm((current) => ({
                      ...current,
                      title: template.title,
                      body: template.body,
                    }));
                  }}
                >
                  {TEMPLATE_LIBRARY.map((template) => (
                    <option key={template.id} value={template.id}>
                      {template.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="audience">Audience</Label>
                <select
                  id="audience"
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={campaignForm.audience}
                  onChange={(event) => setCampaignForm((current) => ({ ...current, audience: event.target.value }))}
                >
                  {AUDIENCE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="channel">Channel</Label>
                <select
                  id="channel"
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={campaignForm.channel}
                  onChange={(event) => setCampaignForm((current) => ({ ...current, channel: event.target.value }))}
                >
                  {CHANNEL_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="schedule">Schedule</Label>
                <Input
                  id="schedule"
                  type="datetime-local"
                  value={campaignForm.scheduled_for}
                  onChange={(event) => setCampaignForm((current) => ({ ...current, scheduled_for: event.target.value }))}
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="class_name">Class</Label>
                <select
                  id="class_name"
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={campaignForm.class_name}
                  onChange={(event) => setCampaignForm((current) => ({ ...current, class_name: event.target.value }))}
                >
                  <option value="">All Classes</option>
                  {[...new Set(classSections.map((entry) => entry.className))].map((className) => (
                    <option key={className} value={className}>
                      {className}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="section_name">Section</Label>
                <select
                  id="section_name"
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={campaignForm.section_name}
                  onChange={(event) => setCampaignForm((current) => ({ ...current, section_name: event.target.value }))}
                >
                  <option value="">All Sections</option>
                  {classSections
                    .filter((entry) => !campaignForm.class_name || entry.className === campaignForm.class_name)
                    .map((entry) => (
                      <option key={entry.key} value={entry.sectionName}>
                        {entry.sectionName}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="campaign_title">Title</Label>
              <Input
                id="campaign_title"
                value={campaignForm.title}
                onChange={(event) => setCampaignForm((current) => ({ ...current, title: event.target.value }))}
                placeholder="Attendance Alert"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="campaign_body">Message</Label>
              <Textarea
                id="campaign_body"
                rows={6}
                value={campaignForm.body}
                onChange={(event) => setCampaignForm((current) => ({ ...current, body: event.target.value }))}
                placeholder="Write the message body that should be sent to the selected audience."
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-4">
              <div>
                <p className="font-semibold text-slate-900">Estimated recipients</p>
                <p className="text-sm text-slate-500">
                  {estimatedRecipients} user{estimatedRecipients === 1 ? "" : "s"} based on your current audience filter.
                </p>
              </div>
              <Button
                onClick={() =>
                  sendCampaignMutation.mutate({
                    title: campaignForm.title,
                    message: campaignForm.body,
                    channel: campaignForm.channel,
                    audience: campaignForm.audience,
                    class_name: campaignForm.class_name,
                    section_name: campaignForm.section_name,
                    scheduled_for: campaignForm.scheduled_for || null,
                    created_by: user?.email || "",
                    created_by_role: role,
                    estimated_recipients: estimatedRecipients,
                    delivery_status: campaignForm.scheduled_for ? "scheduled" : "queued",
                  })
                }
                disabled={!campaignForm.title.trim() || !campaignForm.body.trim() || sendCampaignMutation.isPending}
              >
                {sendCampaignMutation.isPending ? "Saving..." : "Queue Campaign"}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Recent Campaign Log</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentCampaigns.length > 0 ? (
              recentCampaigns.map((campaign) => (
                <div key={campaign.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">{campaign.title || "Communication Campaign"}</p>
                      <p className="text-sm text-slate-500">
                        {formatStatusLabel(campaign.delivery_status || "queued")} via {campaign.channel || "in_app"}
                      </p>
                    </div>
                    <Badge className={STATUS_STYLES[campaign.delivery_status] || "bg-slate-100 text-slate-700"}>
                      {formatStatusLabel(campaign.delivery_status || "queued")}
                    </Badge>
                  </div>
                  <p className="mt-2 text-sm text-slate-600 line-clamp-3">{campaign.message}</p>
                  <p className="mt-2 text-xs text-slate-400">
                    Audience: {campaign.audience || "general"} • {campaign.estimated_recipients || 0} recipients
                  </p>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">No communication campaigns have been queued yet.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <QrCode className="h-5 w-5 text-indigo-600" />
              Automation Center
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {automationMessage ? (
              <Alert className="border-indigo-200 bg-indigo-50">
                <AlertDescription>{automationMessage}</AlertDescription>
              </Alert>
            ) : null}
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-sm text-slate-500">Live class reminders</p>
                <p className="mt-1 text-3xl font-bold text-slate-900">{liveClassAutomationTargets.reminderTargets.length}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {liveClassAutomationTargets.endedClasses.length} class{liveClassAutomationTargets.endedClasses.length === 1 ? "" : "es"} ready to finalize
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-sm text-slate-500">Assignment reminders</p>
                <p className="mt-1 text-3xl font-bold text-slate-900">{assignmentAutomationTargets.length}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {dueSoonAssignments.length} assignment{dueSoonAssignments.length === 1 ? "" : "s"} due soon, {examAssignments.length} exam reminder
                  {examAssignments.length === 1 ? "" : "s"} queued
                </p>
              </div>
              {role === "admin" ? (
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-sm text-slate-500">Fee reminders</p>
                  <p className="mt-1 text-3xl font-bold text-slate-900">{feeAutomationTargets.length}</p>
                  <p className="mt-1 text-xs text-slate-500">Invoices ready for parent notices</p>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-sm text-slate-500">Full sweep</p>
                  <p className="mt-1 text-sm text-slate-600">Live classes, reminders, and status logs sync together from one control panel.</p>
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-3">
              <Button
                onClick={() => liveClassAutomationMutation.mutate()}
                disabled={liveClassAutomationMutation.isPending || (!liveClassAutomationTargets.reminderTargets.length && !liveClassAutomationTargets.endedClasses.length)}
              >
                Run Live Class Sweep
              </Button>
              <Button
                variant="outline"
                onClick={() => assignmentAutomationMutation.mutate({ type: "assignment" })}
                disabled={assignmentAutomationMutation.isPending || dueSoonAssignments.length === 0}
              >
                Run Assignment Reminders
              </Button>
              <Button
                variant="outline"
                onClick={() => assignmentAutomationMutation.mutate({ type: "exam" })}
                disabled={assignmentAutomationMutation.isPending || examAssignments.length === 0}
              >
                Run Exam Reminders
              </Button>
              {role === "admin" ? (
                <Button
                  variant="outline"
                  onClick={() => feeAutomationMutation.mutate()}
                  disabled={feeAutomationMutation.isPending || feeAutomationTargets.length === 0}
                >
                  Run Fee Reminders
                </Button>
              ) : null}
              <Button
                variant="secondary"
                onClick={() => fullAutomationMutation.mutate()}
                disabled={
                  fullAutomationMutation.isPending ||
                  (!liveClassAutomationTargets.reminderTargets.length &&
                    !liveClassAutomationTargets.endedClasses.length &&
                    !dueSoonAssignments.length &&
                    !examAssignments.length &&
                    !(role === "admin" && feeAutomationTargets.length))
                }
              >
                Run Full Sweep
              </Button>
            </div>
            <p className="text-sm text-slate-500">
              The sweep uses the same automation engine as the app shell, so live classes, assignment notices, and fee reminders all follow one shared rule set.
            </p>
          </CardContent>
        </Card>

        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DatabaseZap className="h-5 w-5 text-blue-600" />
              ERP / SIS Sync Workspace
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-slate-600">
              Paste a JSON payload with students and subjects, or run a live ERP/SIS pull when your school system API is connected.
            </p>
            <Textarea
              rows={8}
              value={erpImportText}
              onChange={(event) => setErpImportText(event.target.value)}
              placeholder='{"students":[{"student_email":"student@example.com","class_name":"Grade 10","section_name":"A","parent_email":"parent@example.com"}],"subjects":[{"name":"Mathematics","code":"MATH-10","class_name":"Grade 10","section_name":"A"}]}'
            />
            <div className="flex flex-wrap gap-3">
              <Button
                onClick={() => erpSyncMutation.mutate({ mode: "manual" })}
                disabled={!erpImportText.trim() || erpSyncMutation.isPending}
              >
                {erpSyncMutation.isPending ? "Staging..." : "Stage Pasted Sync"}
              </Button>
              <Button
                variant="outline"
                onClick={() => erpSyncMutation.mutate({ mode: "live" })}
                disabled={!providerStatus.erpSis?.enabled || erpSyncMutation.isPending}
              >
                Run Live ERP/SIS Sync
              </Button>
            </div>
            {!providerStatus.erpSis?.enabled ? (
              <p className="text-sm text-slate-500">Live ERP/SIS sync will unlock after the school API connection is configured.</p>
            ) : null}
            {erpImportMessage ? <p className="text-sm text-slate-500">{erpImportMessage}</p> : null}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BellRing className="h-5 w-5 text-amber-600" />
              Announcement Center
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="announcement_title">Announcement title</Label>
              <Input
                id="announcement_title"
                value={announcementForm.title}
                onChange={(event) => setAnnouncementForm((current) => ({ ...current, title: event.target.value }))}
                placeholder="School closure notice"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="announcement_channel">Default channel</Label>
              <select
                id="announcement_channel"
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                value={announcementForm.channel}
                onChange={(event) => setAnnouncementForm((current) => ({ ...current, channel: event.target.value }))}
              >
                {CHANNEL_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="announcement_body">Notice body</Label>
              <Textarea
                id="announcement_body"
                rows={5}
                value={announcementForm.body}
                onChange={(event) => setAnnouncementForm((current) => ({ ...current, body: event.target.value }))}
                placeholder="Share an admin notice, holiday circular, operational update, or emergency instruction."
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="announcement_attachment">Cloud attachment</Label>
              <Input
                id="announcement_attachment"
                type="file"
                onChange={handleAttachmentUpload}
                disabled={uploadingAttachment}
              />
              {attachmentMessage ? <p className="text-sm text-slate-500">{attachmentMessage}</p> : null}
              {announcementForm.attachment_name ? (
                <p className="text-sm text-slate-500">Attached: {announcementForm.attachment_name}</p>
              ) : null}
            </div>
            <Button
              onClick={() =>
                publishAnnouncementMutation.mutate({
                  title: announcementForm.title,
                  body: announcementForm.body,
                  channel: announcementForm.channel,
                  attachment_url: announcementForm.attachment_url || "",
                  attachment_name: announcementForm.attachment_name || "",
                  created_by: user?.email || "",
                  status: "published",
                })
              }
              disabled={!announcementForm.title.trim() || !announcementForm.body.trim() || publishAnnouncementMutation.isPending}
            >
              {publishAnnouncementMutation.isPending ? "Publishing..." : "Publish Announcement"}
            </Button>
          </CardContent>
        </Card>

        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Delivery Log & Rollout Checklist</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            {recentDeliveryLogs.length > 0 ? (
              recentDeliveryLogs.map((entry) => (
                <div key={entry.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="font-semibold text-slate-900">
                    {formatStatusLabel(entry.delivery_status || "queued")} via {entry.channel || "in_app"}
                  </p>
                  <p className="mt-2 text-sm text-slate-600">
                    {entry.audience || "general"} audience • {entry.estimated_recipients || 0} estimated recipients
                  </p>
                </div>
              ))
            ) : null}
            {[
              "Map ERP/SIS student and parent identifiers to roll number, class, and section.",
              "Route absence alerts to WhatsApp first and SMS as backup for urgent failures.",
              "Enable Google login for staff and parents before opening live communication flows.",
              "Store circulars, reports, and attachments in cloud storage instead of local-only uploads.",
              "Use QR/biometric attendance as the trigger source for same-day communication automations.",
              "Standardize templates for attendance, assignments, exams, fee reminders, and general notices.",
            ].map((item) => (
              <div key={item} className="rounded-xl border border-slate-200 p-4">
                <p className="text-sm text-slate-700">{item}</p>
              </div>
            ))}
            {recentAnnouncements.length > 0 ? (
              recentAnnouncements.map((announcement) => (
                <div key={announcement.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="font-semibold text-slate-900">{announcement.title}</p>
                  <p className="mt-2 text-sm text-slate-600 line-clamp-3">{announcement.body}</p>
                </div>
              ))
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">
                Published announcements will appear here once your communication team starts using the center.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
