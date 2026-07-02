import React, { useEffect, useMemo, useState } from "react";
import { entities } from "@/api";
import * as aiService from "@/api/aiService";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { useAuth } from "@/lib/AuthContext";
import {
  buildClassSectionOverview,
  calculateAttendancePercentage,
  calculateAveragePercentage,
  getRiskStatus,
  normalizeId,
  toNumber,
} from "@/lib/portalData";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AlertCircle,
  BookOpen,
  BellRing,
  Calendar,
  ClipboardList,
  Clock,
  GraduationCap,
  ShieldAlert,
  TrendingUp,
  Video,
  Users,
} from "lucide-react";

import StatsCard from "../components/dashboard/StatsCard";
import PerformanceChart from "../components/dashboard/PerformanceChart";
import SubjectPerformanceCard from "../components/dashboard/SubjectPerformanceChart";
import UpcomingDeadlines from "../components/dashboard/UpcomingDeadlines";
import AIInsights from "../components/dashboard/AIInsights";
import RiskAlerts from "../components/dashboard/RiskAlerts";
import MotivationalCard from "../components/dashboard/MotivationalCard";
import PeerBenchmark from "../components/dashboard/PeerBenchmark";
import PredictiveFailurePanel from "../components/dashboard/PredictiveFailurePanel";
import PointsWidget from "../components/gamification/PointsWidget";
import AchievementUnlock from "../components/gamification/AchievementUnlock";
import { checkAchievements } from "../components/gamification/GamificationHooks";
import UpcomingLiveClassBanner from "@/components/live-classes/UpcomingLiveClassBanner";
import { getVisibleNotifications, markNotificationRead, readNotificationReads } from "@/lib/communication";
import { buildSubjectRiskProfiles } from "@/lib/academicIntelligence";
import {
  buildVirtualClassroomUrl,
  findLiveClassById,
  filterLiveClassesForRole,
  formatLiveClassDateTime,
  getLiveClassRuntimeStatus,
  getUpcomingLiveClass,
} from "@/lib/liveClasses";

const FALLBACK_AI_MARKERS = [
  "This feature is running in Supabase compatibility mode",
  "AI services are not configured yet",
  "Generated title",
];

function lower(value) {
  return String(value || "").trim().toLowerCase();
}

function safePercentage(mark) {
  const maxMarks = toNumber(mark?.max_marks, 0);
  if (maxMarks <= 0) return 0;
  return (toNumber(mark?.marks_obtained, 0) / maxMarks) * 100;
}

function isFallbackIntervention(intervention) {
  if (!intervention) return false;

  const textParts = [
    intervention.title,
    intervention.message,
    ...(Array.isArray(intervention.suggestions) ? intervention.suggestions : []),
  ]
    .filter(Boolean)
    .join(" ");

  return FALLBACK_AI_MARKERS.some((marker) => textParts.includes(marker));
}

function resolveStudentSubjectIds(subjects, enrollments, studentEmail, records = []) {
  const normalizedEmail = lower(studentEmail);
  const subjectIds = new Set();

  enrollments
    .filter((enrollment) => lower(enrollment.student_email || enrollment.studentEmail || enrollment.created_by) === normalizedEmail)
    .forEach((enrollment) => {
      const subjectId = normalizeId(enrollment.subject_id);
      if (subjectId) {
        subjectIds.add(subjectId);
      }
    });

  records.forEach((group) => {
    group.forEach((record) => {
      const recordEmail = lower(record?.student_email || record?.studentEmail || record?.created_by);
      if (recordEmail === normalizedEmail) {
        const subjectId = normalizeId(record?.subject_id);
        if (subjectId) {
          subjectIds.add(subjectId);
        }
      }
    });
  });

  subjects
    .filter((subject) => lower(subject.created_by) === normalizedEmail)
    .forEach((subject) => {
      const subjectId = normalizeId(subject.id);
      if (subjectId) {
        subjectIds.add(subjectId);
      }
    });

  return subjectIds;
}

function scopeStudentRecords(records = [], studentEmail, subjectIds = new Set()) {
  const normalizedEmail = lower(studentEmail);
  if (!normalizedEmail) return [];

  return records.filter((record) => {
    const recordEmail = lower(record.student_email || record.studentEmail || record.created_by);
    if (recordEmail) {
      return recordEmail === normalizedEmail;
    }

    return subjectIds.has(normalizeId(record.subject_id));
  });
}

function getRecordStudentKey(record = {}) {
  return lower(
    record.student_email ||
      record.studentEmail ||
      record.created_by ||
      record.email ||
      record.student_id ||
      record.studentId
  );
}

function buildAdminStudentSnapshots({ enrollments = [], marks = [], attendance = [], subjects = [] }) {
  const subjectMap = new Map(subjects.map((subject) => [normalizeId(subject.id), subject]));
  const snapshots = new Map();

  enrollments
    .filter((enrollment) => enrollment.status !== "dropped")
    .forEach((enrollment, index) => {
      const key =
        getRecordStudentKey(enrollment) ||
        normalizeId(enrollment.id) ||
        `student-${index}`;

      const current = snapshots.get(key) || {
        key,
        studentName:
          enrollment.student_name ||
          enrollment.studentEmail ||
          enrollment.student_email ||
          `Student ${index + 1}`,
        studentEmail: enrollment.student_email || enrollment.studentEmail || "",
        subjectIds: new Set(),
      };

      current.subjectIds.add(normalizeId(enrollment.subject_id));
      snapshots.set(key, current);
    });

  return [...snapshots.values()]
    .map((student) => {
      const studentMarks = marks.filter((mark) => {
        const markOwner = getRecordStudentKey(mark);
        return markOwner
          ? markOwner === student.key
          : student.subjectIds.has(normalizeId(mark.subject_id));
      });

      const studentAttendance = attendance.filter((record) => {
        const recordOwner = getRecordStudentKey(record);
        return recordOwner
          ? recordOwner === student.key
          : student.subjectIds.has(normalizeId(record.subject_id));
      });

      const averageMarks = calculateAveragePercentage(studentMarks);
      const attendanceRate = calculateAttendancePercentage(studentAttendance);
      const status = getRiskStatus(attendanceRate, averageMarks);

      return {
        ...student,
        subjects: [...student.subjectIds]
          .map((subjectId) => subjectMap.get(subjectId))
          .filter(Boolean),
        subjectCount: student.subjectIds.size,
        markCount: studentMarks.length,
        attendanceCount: studentAttendance.length,
        averageMarks,
        attendanceRate,
        status,
      };
    })
    .sort((left, right) => {
      const statusOrder = { Critical: 0, "At Risk": 1, "On Track": 2 };
      return (statusOrder[left.status] ?? 99) - (statusOrder[right.status] ?? 99);
    });
}

function buildAdminSubjectHealth({ subjects = [], marks = [], attendance = [], enrollments = [] }) {
  return subjects
    .map((subject) => {
      const subjectId = normalizeId(subject.id);
      const subjectMarks = marks.filter((mark) => normalizeId(mark.subject_id) === subjectId);
      const subjectAttendance = attendance.filter((record) => normalizeId(record.subject_id) === subjectId);
      const activeEnrollments = enrollments.filter(
        (enrollment) => normalizeId(enrollment.subject_id) === subjectId && enrollment.status !== "dropped"
      );
      const averageMarks = calculateAveragePercentage(subjectMarks);
      const attendanceRate = calculateAttendancePercentage(subjectAttendance);
      const riskStatus = getRiskStatus(attendanceRate, averageMarks);

      return {
        id: subject.id,
        name: subject.name,
        teacher: subject.teacher || subject.teacher_email || "Unassigned",
        students: activeEnrollments.length,
        averageMarks,
        attendanceRate,
        riskStatus,
      };
    })
    .sort((left, right) => (left.averageMarks ?? 0) - (right.averageMarks ?? 0));
}

function buildAdminRecentActivity({ attendance = [], assignments = [], interventions = [], subjects = [] }) {
  const subjectMap = new Map(subjects.map((subject) => [normalizeId(subject.id), subject]));

  const items = [
    ...attendance.slice(0, 8).map((record) => ({
      id: `attendance-${record.id || Math.random()}`,
      title: `Attendance ${record.status || "updated"}`,
      subtitle:
        `${record.student_name || record.student_email || "Student"} • ${
          subjectMap.get(normalizeId(record.subject_id))?.name || "Unknown subject"
        }`,
      timestamp: record.date || record.created_date,
    })),
    ...assignments.slice(0, 8).map((assignment) => ({
      id: `assignment-${assignment.id || Math.random()}`,
      title: assignment.title || "Assignment updated",
      subtitle: subjectMap.get(normalizeId(assignment.subject_id))?.name || "Unknown subject",
      timestamp: assignment.due_date || assignment.created_date,
    })),
    ...interventions.slice(0, 8).map((intervention) => ({
      id: `intervention-${intervention.id || Math.random()}`,
      title: intervention.title || intervention.type || "Intervention",
      subtitle: intervention.student_email || intervention.student_name || "Student support item",
      timestamp: intervention.created_date,
    })),
  ];

  return items
    .filter((item) => item.timestamp)
    .sort((left, right) => String(right.timestamp).localeCompare(String(left.timestamp)))
    .slice(0, 8);
}

export default function Dashboard() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [analyzing, setAnalyzing] = useState(false);
  const [currentMotivation, setCurrentMotivation] = useState(null);
  const [unlockedAchievement, setUnlockedAchievement] = useState(null);
  const [notificationRefreshKey, setNotificationRefreshKey] = useState(0);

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
    queryFn: () => entities.Assignment.list(),
    initialData: [],
  });

  const { data: attendance = [] } = useQuery({
    queryKey: ["attendance"],
    queryFn: () => entities.AttendanceRecord.list("-date"),
    initialData: [],
  });

  const { data: studySessions = [] } = useQuery({
    queryKey: ["study-sessions"],
    queryFn: () => entities.StudySession.list("-date"),
    initialData: [],
  });

  const { data: interventions = [], refetch: refetchInterventions } = useQuery({
    queryKey: ["interventions"],
    queryFn: () => entities.AIIntervention.list("-created_date"),
    initialData: [],
  });

  const { data: pointsTransactions = [] } = useQuery({
    queryKey: ["points-transactions"],
    queryFn: () => entities.PointsTransaction.list("-date"),
    initialData: [],
  });

  const { data: enrollments = [] } = useQuery({
    queryKey: ["enrollments"],
    queryFn: () => entities.Enrollment.list(),
    initialData: [],
  });
  const { data: liveClasses = [] } = useQuery({
    queryKey: ["live-classes"],
    queryFn: () => entities.LiveClass.list("-created_date"),
    initialData: [],
    refetchInterval: 30 * 1000,
    refetchIntervalInBackground: true,
  });

  const { data: systemNotifications = [] } = useQuery({
    queryKey: ["system-notifications"],
    queryFn: () => entities.SystemNotification.list("-created_date"),
    initialData: [],
    refetchInterval: 30 * 1000,
    refetchIntervalInBackground: true,
  });

  const studentEmail = lower(user?.email);
  const normalizedRole = lower(user?.role);
  const isAdmin = normalizedRole === "admin";
  const studentSubjectIds = resolveStudentSubjectIds(subjects, enrollments, studentEmail, [
    marks,
    attendance,
    studySessions,
    pointsTransactions,
    interventions,
  ]);

  const scopedSubjects = subjects.filter((subject) => studentSubjectIds.has(normalizeId(subject.id)));
  const scopedMarks = scopeStudentRecords(marks, studentEmail, studentSubjectIds);
  const scopedAssignments = assignments.filter((assignment) => studentSubjectIds.has(normalizeId(assignment.subject_id)));
  const scopedAttendance = scopeStudentRecords(attendance, studentEmail, studentSubjectIds);
  const scopedStudySessions = scopeStudentRecords(studySessions, studentEmail, studentSubjectIds);
  const scopedInterventions = scopeStudentRecords(
    interventions.filter((intervention) => !isFallbackIntervention(intervention)),
    studentEmail,
    studentSubjectIds
  );
  const scopedPointsTransactions = scopeStudentRecords(pointsTransactions, studentEmail, studentSubjectIds);
  const scopedEnrollments = enrollments.filter((enrollment) => {
    const ownerEmail = lower(enrollment.student_email || enrollment.studentEmail || enrollment.created_by);
    return ownerEmail === studentEmail && String(enrollment.status || "").toLowerCase() !== "dropped";
  });
  const subjectRiskProfiles = buildSubjectRiskProfiles({
    subjects: scopedSubjects,
    marks: scopedMarks,
    attendance: scopedAttendance,
    studySessions: scopedStudySessions,
    assignments: scopedAssignments,
    assignmentSubmissions: [],
  });

  const adminStudentSnapshots = useMemo(
    () => buildAdminStudentSnapshots({ enrollments, marks, attendance, subjects }),
    [attendance, enrollments, marks, subjects]
  );
  const adminSubjectHealth = useMemo(
    () => buildAdminSubjectHealth({ subjects, marks, attendance, enrollments }),
    [attendance, enrollments, marks, subjects]
  );
  const adminClassSections = useMemo(
    () => buildClassSectionOverview({ subjects, enrollments }),
    [enrollments, subjects]
  );
  const adminRecentActivity = useMemo(
    () => buildAdminRecentActivity({ attendance, assignments, interventions, subjects }),
    [assignments, attendance, interventions, subjects]
  );
  const studentLiveClasses = useMemo(
    () =>
      filterLiveClassesForRole({
        liveClasses,
        role: normalizedRole,
        user,
        subjects,
        enrollments,
      }),
    [liveClasses, normalizedRole, user, subjects, enrollments]
  );
  const visibleNotifications = useMemo(
    () => getVisibleNotifications({ notifications: systemNotifications, user, enrollments, subjects }),
    [enrollments, subjects, systemNotifications, user]
  );
  const readNotificationIds = useMemo(
    () => readNotificationReads(user?.email),
    [notificationRefreshKey, user?.email]
  );
  const liveClassAlerts = useMemo(() => {
    const seenLiveClassIds = new Set();
    return visibleNotifications
      .filter((notification) => String(notification.live_class_id || "").trim())
      .map((notification) => {
        const liveClass = findLiveClassById(liveClasses, notification.live_class_id);
        if (!liveClass) {
          return null;
        }

        const runtimeStatus = getLiveClassRuntimeStatus(liveClass, new Date());
        if (runtimeStatus !== "scheduled" && runtimeStatus !== "live") {
          return null;
        }

        return { notification, liveClass, runtimeStatus };
      })
      .filter((entry) => {
        if (!entry) return false;
        if (readNotificationIds.includes(entry.notification.id)) return false;

        const liveClassId = normalizeId(entry.liveClass.id);
        if (seenLiveClassIds.has(liveClassId)) {
          return false;
        }

        seenLiveClassIds.add(liveClassId);
        return true;
      })
      .sort((left, right) =>
        String(right.notification.created_date || right.notification.updated_date || "").localeCompare(
          String(left.notification.created_date || left.notification.updated_date || "")
        )
      );
  }, [liveClasses, readNotificationIds, visibleNotifications]);
  const primaryLiveClassAlert = liveClassAlerts[0] || null;
  const upcomingLiveClass = useMemo(
    () => (isAdmin ? null : getUpcomingLiveClass(studentLiveClasses, new Date())),
    [isAdmin, studentLiveClasses]
  );

  const dismissInterventionMutation = useMutation({
    mutationFn: (id) => entities.AIIntervention.update(id, { is_dismissed: true, is_read: true }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["interventions"] });
    },
  });

  useEffect(() => {
    if (isAdmin) return;
    if (scopedSubjects.length > 0 && (scopedMarks.length > 0 || scopedAttendance.length > 0 || scopedStudySessions.length > 0)) {
      performRiskAnalysis();
      showPeriodicMotivation();
    }
  }, [isAdmin, scopedSubjects.length, scopedMarks.length, scopedAttendance.length, scopedStudySessions.length]);

  useEffect(() => {
    if (isAdmin) return;
    if (scopedMarks.length > 0 && scopedStudySessions.length > 0 && scopedAssignments.length > 0 && scopedSubjects.length > 0) {
      checkForNewAchievements();
    }
  }, [isAdmin, scopedMarks.length, scopedStudySessions.length, scopedAssignments.length, scopedSubjects.length]);

  const performRiskAnalysis = async () => {
    setAnalyzing(true);
    try {
      const atRiskSubjects = subjectRiskProfiles.filter(
        (profile) =>
          profile.dangerScore >= 55 &&
          (profile.marksCount >= 2 || profile.attendancePercentage !== null || profile.totalStudyHours > 0)
      );

      const existingInterventions = scopedInterventions.filter(
        (intervention) => intervention.type === "risk_alert" && !intervention.is_dismissed
      );

      for (const riskSubject of atRiskSubjects) {
        const alreadyAlerted = existingInterventions.some(
          (intervention) => normalizeId(intervention.subject_id) === normalizeId(riskSubject.subject.id)
        );

        if (alreadyAlerted) continue;

        const aiResponse = await aiService.generateAIIntervention({
          subject: {
            id: riskSubject.subject.id,
            name: riskSubject.subject.name,
            credits: riskSubject.subject.credits,
          },
          currentAverage: Number((riskSubject.averageMarks ?? 0).toFixed(1)),
          attendancePercentage: riskSubject.attendancePercentage,
          totalStudyHours: Number(riskSubject.totalStudyHours.toFixed(1)),
          dangerScore: Math.round(riskSubject.dangerScore),
          examDaysRemaining: riskSubject.nextExam?.daysUntil ?? null,
          assessmentCount: riskSubject.marksCount,
          recentMarks: scopedMarks
            .filter((mark) => normalizeId(mark.subject_id) === normalizeId(riskSubject.subject.id))
            .slice(0, 3)
            .map((mark) => ({
            title: mark.title || "Assessment",
            score: `${toNumber(mark.marks_obtained, 0)}/${toNumber(mark.max_marks, 0)}`,
            percentage: Number(safePercentage(mark).toFixed(1)),
          })),
        });

        await entities.AIIntervention.create({
          subject_id: riskSubject.subject.id,
          student_email: studentEmail,
          type: "risk_alert",
          severity: aiResponse.severity || "medium",
          title: `${riskSubject.subject.name} Needs Attention`,
          message:
            aiResponse.message ||
            `Danger score ${Math.round(riskSubject.dangerScore)}/100: ${riskSubject.subject.name} is trending toward a risky exam outcome.`,
          suggestions: aiResponse.suggestions || [
            "Schedule dedicated study time for this subject",
            "Review recent exam mistakes and understand concepts",
            "Seek help from teacher or study group",
          ],
          predicted_grade: aiResponse.predicted_grade,
          current_performance: riskSubject.averageMarks,
          danger_score: Math.round(riskSubject.dangerScore),
          fail_likelihood: Math.round(riskSubject.failLikelihood),
          exam_title: riskSubject.nextExam?.title || "",
          exam_due_date: riskSubject.nextExam?.due_date || "",
          days_until_exam: riskSubject.nextExam?.daysUntil ?? null,
          is_read: false,
          is_dismissed: false,
        });
      }

      refetchInterventions();
    } catch (error) {
      console.error("Risk analysis error:", error);
    } finally {
      setAnalyzing(false);
    }
  };

  const showPeriodicMotivation = async () => {
    const activeMotivation = scopedInterventions.find(
      (intervention) =>
        (intervention.type === "motivation" ||
          intervention.type === "study_tip" ||
          intervention.type === "celebration") &&
        !intervention.is_dismissed
    );

    if (activeMotivation) {
      setCurrentMotivation(activeMotivation);
      return;
    }

    const today = new Date().toISOString().split("T")[0];
    const todayInterventions = scopedInterventions.filter(
      (intervention) =>
        intervention.created_date?.split("T")[0] === today &&
        (intervention.type === "motivation" || intervention.type === "study_tip")
    );

    if (todayInterventions.length > 0) return;

    try {
      const totalStudyTime = scopedStudySessions.reduce(
        (sum, session) => sum + toNumber(session.duration_minutes, 0),
        0
      );
      const recentSessions = scopedStudySessions.slice(0, 7);
      const avgFocusScore = recentSessions.length
        ? recentSessions.reduce((sum, session) => sum + toNumber(session.focus_score, 0), 0) / recentSessions.length
        : 0;

      const completedAssignments = scopedAssignments.filter((assignment) => assignment.status === "completed").length;
      const pendingAssignments = scopedAssignments.filter((assignment) => assignment.status !== "completed").length;

      let messageType = "motivation";
      if (completedAssignments >= 3 && avgFocusScore >= 8) {
        messageType = "celebration";
      } else if (Math.random() > 0.5) {
        messageType = "study_tip";
      }

      const aiResponse = await aiService.generateMotivationMessage({
        type: messageType,
        totalStudyTime,
        averageFocusScore: Number(avgFocusScore.toFixed(1)),
        completedAssignments,
        pendingAssignments,
        activeSubjects: scopedSubjects.length,
      });

      const newIntervention = await entities.AIIntervention.create({
        student_email: studentEmail,
        type: messageType,
        title: aiResponse.title || "Keep Going!",
        message: aiResponse.message || "You're making steady progress. Stay consistent.",
        suggestions: aiResponse.suggestions || ["Take regular breaks", "Review your notes daily"],
        is_read: false,
        is_dismissed: false,
      });

      setCurrentMotivation(newIntervention);
      refetchInterventions();
    } catch (error) {
      console.error("Motivation generation error:", error);
    }
  };

  const handleDismissIntervention = (id) => {
    dismissInterventionMutation.mutate(id);
    if (currentMotivation?.id === id) {
      setCurrentMotivation(null);
    }
  };

  const handleViewRiskDetails = async (alert) => {
    await entities.AIIntervention.update(alert.id, { is_read: true });
    window.location.href = createPageUrl("AIAssistant") + `?subject=${alert.subject_id}&intervention=${alert.id}`;
  };

  const handleMarkLiveClassNotificationRead = (notificationId) => {
    markNotificationRead(user?.email, notificationId);
    setNotificationRefreshKey((value) => value + 1);
  };

  const calculateGPA = () => {
    if (scopedMarks.length === 0 || scopedSubjects.length === 0) return "N/A";

    const subjectGPAs = scopedSubjects
      .map((subject) => {
        const subjectMarks = scopedMarks.filter((mark) => normalizeId(mark.subject_id) === normalizeId(subject.id));
        if (subjectMarks.length === 0) return null;

        const weightedScore = subjectMarks.reduce((sum, mark) => {
          const percentage = safePercentage(mark);
          const weight = toNumber(mark.weightage, 10);
          return sum + percentage * weight;
        }, 0);

        const totalWeight = subjectMarks.reduce((sum, mark) => sum + toNumber(mark.weightage, 10), 0);
        if (!totalWeight) return null;

        const avgPercentage = weightedScore / totalWeight;

        let gpa = 0;
        if (avgPercentage >= 90) gpa = 10;
        else if (avgPercentage >= 80) gpa = 9;
        else if (avgPercentage >= 70) gpa = 8;
        else if (avgPercentage >= 60) gpa = 7;
        else if (avgPercentage >= 55) gpa = 6;
        else if (avgPercentage >= 50) gpa = 5;
        else if (avgPercentage >= 45) gpa = 4;

        return { gpa, credits: toNumber(subject.credits, 3) || 3 };
      })
      .filter(Boolean);

    if (subjectGPAs.length === 0) return "N/A";

    const totalCredits = subjectGPAs.reduce((sum, item) => sum + item.credits, 0);
    if (!totalCredits) return "N/A";

    const weightedGPA = subjectGPAs.reduce((sum, item) => sum + item.gpa * item.credits, 0);
    return (weightedGPA / totalCredits).toFixed(2);
  };

  const calculateAttendancePercentage = () => {
    if (scopedAttendance.length === 0) return 0;
    const present = scopedAttendance.filter(
      (record) => record.status === "present" || record.status === "late" || record.status === "excused"
    ).length;
    return ((present / scopedAttendance.length) * 100).toFixed(1);
  };

  const getUpcomingDeadlines = () =>
    scopedAssignments
      .filter((assignment) => assignment.status !== "completed" && assignment.due_date)
      .sort((left, right) => new Date(left.due_date) - new Date(right.due_date))
      .slice(0, 5);

  const getPerformanceChartData = () =>
    scopedMarks
      .filter((mark) => toNumber(mark.max_marks, 0) > 0)
      .slice(0, 10)
      .reverse()
      .map((mark) => {
        const subject = scopedSubjects.find((item) => normalizeId(item.id) === normalizeId(mark.subject_id));
        return {
          name: `${subject?.name?.substring(0, 8) || "Subject"} - ${mark.exam_type || "Assessment"}`,
          score: safePercentage(mark),
        };
      });

  const totalStudyHours = Math.floor(
    scopedStudySessions.reduce((sum, session) => sum + toNumber(session.duration_minutes, 0), 0) / 60
  );

  const unreadRiskAlerts = scopedInterventions.filter(
    (intervention) => intervention.type === "risk_alert" && !intervention.is_dismissed
  ).length;

  const checkForNewAchievements = async () => {
    const userStats = {
      totalStudyHours: Math.floor(
        scopedStudySessions.reduce((sum, session) => sum + toNumber(session.duration_minutes, 0), 0) / 60
      ),
      studyStreak: 0,
      completedAssignments: scopedAssignments.filter((assignment) => assignment.status === "completed").length,
      perfectScores: scopedMarks.filter(
        (mark) => toNumber(mark.max_marks, 0) > 0 && toNumber(mark.marks_obtained, 0) === toNumber(mark.max_marks, 0)
      ).length,
      totalAssessments: scopedMarks.length,
      gpa: parseFloat(calculateGPA()) || 0,
    };

    const newAchievements = await checkAchievements(userStats);
    if (newAchievements.length > 0) {
      setUnlockedAchievement(newAchievements[0]);
    }
  };

  const totalPoints = scopedPointsTransactions.reduce((sum, transaction) => sum + toNumber(transaction.points, 0), 0);
  const todayPoints = scopedPointsTransactions
    .filter(
      (transaction) =>
        new Date(transaction.date || transaction.created_date).toDateString() === new Date().toDateString()
    )
    .reduce((sum, transaction) => sum + toNumber(transaction.points, 0), 0);

  if (isAdmin) {
    const activeStudents = adminStudentSnapshots.length;
    const activeTeachers = new Set(
      subjects
        .map((subject) => lower(subject.teacher_email || subject.teacher || subject.created_by))
        .filter(Boolean)
    ).size;
    const atRiskStudents = adminStudentSnapshots.filter((student) => student.status !== "On Track");
    const criticalStudents = adminStudentSnapshots.filter((student) => student.status === "Critical");
    const overallAttendance =
      calculateAttendancePercentage(attendance)?.toFixed(1) || "0.0";
    const overallAverageMarks =
      calculateAveragePercentage(marks)?.toFixed(1) || "0.0";
    const pendingAssignments = assignments.filter((assignment) => assignment.status !== "completed");
    const recentInterventions = interventions.filter((item) => !item.is_dismissed).slice(0, 5);
    const weakestSubjects = adminSubjectHealth.slice(0, 5);

    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 p-6">
        <div className="mx-auto max-w-7xl space-y-6">
          <div>
            <h1 className="bg-gradient-to-r from-indigo-600 to-blue-600 bg-clip-text text-4xl font-bold text-transparent">
              Admin Dashboard
            </h1>
            <p className="mt-2 text-slate-600">
              Institution-wide visibility across students, teachers, attendance, marks, and operational risk.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <StatsCard
              title="Active Students"
              value={activeStudents}
              subtitle={`${criticalStudents.length} critical`}
              icon={GraduationCap}
              color="from-indigo-500 to-blue-600"
            />
            <StatsCard
              title="Active Teachers"
              value={activeTeachers}
              subtitle={`${subjects.length} subjects across ${adminClassSections.length} class-sections`}
              icon={Users}
              color="from-emerald-500 to-teal-600"
            />
            <StatsCard
              title="Institution Avg"
              value={`${overallAverageMarks}%`}
              subtitle={`${overallAttendance}% attendance`}
              icon={TrendingUp}
              color="from-purple-500 to-violet-600"
            />
            <StatsCard
              title="Open Risks"
              value={atRiskStudents.length}
              subtitle={`${pendingAssignments.length} pending assignments`}
              icon={ShieldAlert}
              color="from-amber-500 to-orange-600"
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
            <Card className="bg-white/80 backdrop-blur-sm">
              <CardHeader>
                <CardTitle>Admin Action Center</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 md:grid-cols-2">
                <Button asChild className="justify-start">
                  <Link to={createPageUrl("TeacherAttendance")}>
                    <Calendar className="mr-2 h-4 w-4" />
                    Edit Attendance
                  </Link>
                </Button>
                <Button asChild variant="outline" className="justify-start">
                  <Link to={createPageUrl("TeacherMarks")}>
                    <TrendingUp className="mr-2 h-4 w-4" />
                    Review Marks
                  </Link>
                </Button>
                <Button asChild variant="outline" className="justify-start">
                  <Link to={createPageUrl("TeacherStudents")}>
                    <Users className="mr-2 h-4 w-4" />
                    Student Directory
                  </Link>
                </Button>
                <Button asChild variant="outline" className="justify-start">
                  <Link to={createPageUrl("TeacherAssignments")}>
                    <ClipboardList className="mr-2 h-4 w-4" />
                    Assignment Control
                  </Link>
                </Button>
              </CardContent>
            </Card>

            <Card className="bg-white/80 backdrop-blur-sm">
              <CardHeader>
                <CardTitle>System Snapshot</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-sm text-slate-500">Attendance Records</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">{attendance.length}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-sm text-slate-500">Assessments Logged</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">{marks.length}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-sm text-slate-500">Study Sessions</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">{studySessions.length}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-sm text-slate-500">Interventions</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">{interventions.length}</p>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
            <Card className="bg-white/80 backdrop-blur-sm">
              <CardHeader>
                <CardTitle>Highest Priority Students</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {atRiskStudents.length > 0 ? (
                  atRiskStudents.slice(0, 6).map((student) => (
                    <div key={student.key} className="rounded-xl border border-slate-200 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-slate-900">{student.studentName}</p>
                          <p className="text-sm text-slate-500">{student.studentEmail || "No email"}</p>
                        </div>
                        <Badge
                          className={
                            student.status === "Critical"
                              ? "bg-red-100 text-red-700"
                              : "bg-amber-100 text-amber-700"
                          }
                        >
                          {student.status}
                        </Badge>
                      </div>
                      <div className="mt-3 grid gap-3 text-sm text-slate-600 md:grid-cols-3">
                        <div>Subjects: {student.subjectCount}</div>
                        <div>Marks: {student.averageMarks?.toFixed(1) ?? "N/A"}%</div>
                        <div>Attendance: {student.attendanceRate?.toFixed(1) ?? "N/A"}%</div>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No at-risk students are visible right now.</p>
                )}
              </CardContent>
            </Card>

            <Card className="bg-white/80 backdrop-blur-sm">
              <CardHeader>
                <CardTitle>Weakest Subjects</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {weakestSubjects.length > 0 ? (
                  weakestSubjects.map((subject) => (
                    <div key={subject.id} className="rounded-xl border border-slate-200 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-slate-900">{subject.name}</p>
                          <p className="text-sm text-slate-500">{subject.teacher}</p>
                        </div>
                        <Badge
                          className={
                            subject.riskStatus === "Critical"
                              ? "bg-red-100 text-red-700"
                              : subject.riskStatus === "At Risk"
                                ? "bg-amber-100 text-amber-700"
                                : "bg-emerald-100 text-emerald-700"
                          }
                        >
                          {subject.riskStatus}
                        </Badge>
                      </div>
                      <div className="mt-3 grid gap-3 text-sm text-slate-600 md:grid-cols-3">
                        <div>Students: {subject.students}</div>
                        <div>Marks: {subject.averageMarks?.toFixed(1) ?? "N/A"}%</div>
                        <div>Attendance: {subject.attendanceRate?.toFixed(1) ?? "N/A"}%</div>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">Subject health data will appear as records accumulate.</p>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
            <Card className="bg-white/80 backdrop-blur-sm">
              <CardHeader>
                <CardTitle>Classes and Sections</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {adminClassSections.length > 0 ? (
                  adminClassSections.map((item) => (
                    <div key={item.key} className="rounded-xl border border-slate-200 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-slate-900">{item.className}</p>
                          <p className="text-sm text-slate-500">Section {item.sectionName}</p>
                        </div>
                        <Badge className="bg-indigo-100 text-indigo-700">{item.students} students</Badge>
                      </div>
                      <p className="mt-2 text-sm text-slate-600">{item.subjects} subjects assigned</p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No class or section records have been configured yet.</p>
                )}
              </CardContent>
            </Card>

            <Card className="bg-white/80 backdrop-blur-sm">
              <CardHeader>
                <CardTitle>Recent Activity Feed</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {adminRecentActivity.length > 0 ? (
                  adminRecentActivity.map((item) => (
                    <div key={item.id} className="rounded-xl border border-slate-200 p-4">
                      <p className="font-semibold text-slate-900">{item.title}</p>
                      <p className="text-sm text-slate-500">{item.subtitle}</p>
                      <p className="mt-1 text-xs text-slate-400">{item.timestamp}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No recent institution activity is available yet.</p>
                )}
              </CardContent>
            </Card>

            <Card className="bg-white/80 backdrop-blur-sm">
              <CardHeader>
                <CardTitle>Latest Interventions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {recentInterventions.length > 0 ? (
                  recentInterventions.map((item) => (
                    <div key={item.id} className="rounded-xl border border-slate-200 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-slate-900">{item.title || "Intervention"}</p>
                          <p className="text-sm text-slate-500">{item.student_email || item.student_name || "Student"}</p>
                        </div>
                        <Badge className="bg-blue-100 text-blue-700">{item.type || "alert"}</Badge>
                      </div>
                      <p className="mt-2 text-sm text-slate-600">{item.message || "No summary available."}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No intervention items have been created yet.</p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  if (!isAdmin && scopedEnrollments.length === 0 && scopedSubjects.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 px-4 py-4 sm:px-6 sm:py-6">
        <div className="mx-auto max-w-5xl">
          <Card className="border-slate-200 bg-white/85 p-12 text-center shadow-sm">
            <CardContent className="space-y-4">
              <GraduationCap className="mx-auto h-16 w-16 text-slate-400" />
              <div>
                <h1 className="text-3xl font-bold text-blue-700">Welcome to EduTrackX</h1>
                <p className="mt-2 text-slate-600">
                  Your student account is ready, but you are not enrolled in any classes yet.
                </p>
              </div>
              <div className="flex justify-center">
                <Button asChild className="bg-gradient-to-r from-blue-600 to-indigo-600">
                  <Link to={createPageUrl("Enrollments")}>Set Up My Enrollments</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 px-4 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto max-w-7xl">
        {unlockedAchievement ? (
          <AchievementUnlock achievement={unlockedAchievement} onClose={() => setUnlockedAchievement(null)} />
        ) : null}

        <div className="mb-6 sm:mb-8">
          <h1 className="mb-2 text-3xl font-bold text-blue-700 sm:text-4xl">
            Dashboard
          </h1>
          <p className="max-w-2xl text-sm leading-6 text-gray-600 sm:text-base">Welcome back! Here's your academic overview</p>
          {analyzing ? (
            <div className="mt-2 flex items-center gap-2 text-sm text-blue-600">
              <div className="h-4 w-4 animate-spin rounded-full border-b-2 border-blue-600" />
              <span>Analyzing your performance...</span>
            </div>
          ) : null}
        </div>

        {primaryLiveClassAlert ? (
          <div className="mb-6">
            <Card className="border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-sky-50 shadow-sm">
              <CardContent className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-indigo-600">
                    <BellRing className="h-4 w-4" />
                    <span className="text-xs font-semibold uppercase tracking-[0.25em]">New class notification</span>
                    {liveClassAlerts.length > 1 ? (
                      <Badge className="bg-indigo-100 text-indigo-700">+{liveClassAlerts.length - 1} more</Badge>
                    ) : null}
                  </div>
                  <div>
                    <p className="text-lg font-semibold text-slate-900">
                      {primaryLiveClassAlert.liveClass.subject_name || "Online class"} is ready to join
                    </p>
                    <p className="text-sm text-slate-600">
                      {primaryLiveClassAlert.liveClass.topic || "Online session"} at{" "}
                      {formatLiveClassDateTime(primaryLiveClassAlert.liveClass)}.
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      {primaryLiveClassAlert.notification.message || primaryLiveClassAlert.notification.body}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                  <Button asChild>
                    <Link
                      to={buildVirtualClassroomUrl(primaryLiveClassAlert.liveClass)}
                      onClick={() => handleMarkLiveClassNotificationRead(primaryLiveClassAlert.notification.id)}
                    >
                      <Video className="mr-2 h-4 w-4" />
                      Join Class
                    </Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link to={createPageUrl("Notifications")}>View Notifications</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        ) : null}

        <div className="mb-6">
          <PointsWidget points={totalPoints} recentPoints={todayPoints} />
        </div>

        {unreadRiskAlerts > 0 ? (
          <div className="mb-6">
            <RiskAlerts
              alerts={scopedInterventions}
              subjects={scopedSubjects}
              onDismiss={handleDismissIntervention}
              onViewDetails={handleViewRiskDetails}
            />
          </div>
        ) : null}

        {currentMotivation ? (
          <div className="mb-6">
            <MotivationalCard message={currentMotivation} onDismiss={handleDismissIntervention} />
          </div>
        ) : null}

        {upcomingLiveClass ? (
          <div className="mb-6">
            <UpcomingLiveClassBanner
              liveClass={upcomingLiveClass}
              title="Upcoming online class"
              description="Enter the EduTrackX classroom hub and your attendance will be captured automatically."
              actionLabel="Join Class"
              actionUrl={buildVirtualClassroomUrl(upcomingLiveClass)}
            />
          </div>
        ) : null}

        <div className="mb-8 grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-4">
          <StatsCard
            title="Current GPA"
            value={calculateGPA()}
            icon={TrendingUp}
            color="from-blue-500 to-cyan-500"
            subtitle="Out of 10.0"
          />
          <StatsCard
            title="Total Subjects"
            value={scopedSubjects.length}
            icon={BookOpen}
            color="from-purple-500 to-pink-500"
            subtitle="Active courses"
          />
          <StatsCard
            title="Attendance"
            value={`${calculateAttendancePercentage()}%`}
            icon={Calendar}
            color="from-green-500 to-emerald-500"
            subtitle={`${scopedAttendance.length} total records`}
          />
          <StatsCard
            title="Study Hours"
            value={totalStudyHours}
            icon={Clock}
            color="from-orange-500 to-red-500"
            subtitle="Total logged time"
          />
        </div>

        {unreadRiskAlerts > 0 ? (
          <div className="mb-6 flex flex-col gap-4 rounded-lg border-2 border-red-300 bg-red-100 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3 sm:items-center">
              <AlertCircle className="h-6 w-6 text-red-600" />
              <div>
                <p className="font-bold text-red-900">
                  {unreadRiskAlerts} subject{unreadRiskAlerts > 1 ? "s" : ""} need
                  {unreadRiskAlerts === 1 ? "s" : ""} your attention
                </p>
                <p className="text-sm text-red-700">AI has identified areas where you may be at risk</p>
              </div>
            </div>
            <Link to={createPageUrl("AIAssistant")}>
              <Button variant="outline" className="border-red-400">
                Get Help Now
              </Button>
            </Link>
          </div>
        ) : null}

        <div className="mb-8 grid gap-4 sm:gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <PerformanceChart data={getPerformanceChartData()} title="Recent Performance Trend" type="area" />
          </div>
          <div>
            <UpcomingDeadlines deadlines={getUpcomingDeadlines()} subjects={scopedSubjects} />
          </div>
        </div>

        <div className="mb-6 sm:mb-8">
          <PredictiveFailurePanel profiles={subjectRiskProfiles} />
        </div>

        <div className="mb-6 sm:mb-8">
          <PeerBenchmark
            currentEmail={studentEmail}
            subjects={scopedSubjects}
            enrollments={enrollments}
            marks={marks}
            attendance={attendance}
          />
        </div>

        <div className="mb-6 sm:mb-8">
          <h2 className="mb-4 text-xl font-bold sm:text-2xl">Subject Performance</h2>
          <div className="grid gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
            {scopedSubjects.map((subject) => (
              <SubjectPerformanceCard
                key={subject.id}
                subject={subject}
                marks={scopedMarks.filter((mark) => normalizeId(mark.subject_id) === normalizeId(subject.id))}
              />
            ))}
          </div>
        </div>

        <AIInsights
          subjects={scopedSubjects}
          marks={scopedMarks}
          assignments={scopedAssignments}
          studySessions={scopedStudySessions}
        />
      </div>
    </div>
  );
}




