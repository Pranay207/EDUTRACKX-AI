import React, { useEffect, useState } from "react";
import { entities } from "@/api";
import * as aiService from "@/api/aiService";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { useAuth } from "@/lib/AuthContext";
import { normalizeId, toNumber } from "@/lib/portalData";
import { Button } from "@/components/ui/button";
import { BookOpen, Calendar, Clock, TrendingUp, AlertCircle } from "lucide-react";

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
import { buildSubjectRiskProfiles } from "@/lib/academicIntelligence";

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

export default function Dashboard() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [analyzing, setAnalyzing] = useState(false);
  const [currentMotivation, setCurrentMotivation] = useState(null);
  const [unlockedAchievement, setUnlockedAchievement] = useState(null);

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

  const studentEmail = lower(user?.email);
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
  const subjectRiskProfiles = buildSubjectRiskProfiles({
    subjects: scopedSubjects,
    marks: scopedMarks,
    attendance: scopedAttendance,
    studySessions: scopedStudySessions,
    assignments: scopedAssignments,
    assignmentSubmissions: [],
  });

  const dismissInterventionMutation = useMutation({
    mutationFn: (id) => entities.AIIntervention.update(id, { is_dismissed: true, is_read: true }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["interventions"] });
    },
  });

  useEffect(() => {
    if (scopedSubjects.length > 0 && (scopedMarks.length > 0 || scopedAttendance.length > 0 || scopedStudySessions.length > 0)) {
      performRiskAnalysis();
      showPeriodicMotivation();
    }
  }, [scopedSubjects.length, scopedMarks.length, scopedAttendance.length, scopedStudySessions.length]);

  useEffect(() => {
    if (scopedMarks.length > 0 && scopedStudySessions.length > 0 && scopedAssignments.length > 0 && scopedSubjects.length > 0) {
      checkForNewAchievements();
    }
  }, [scopedMarks.length, scopedStudySessions.length, scopedAssignments.length, scopedSubjects.length]);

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

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 p-6">
      <div className="mx-auto max-w-7xl">
        {unlockedAchievement ? (
          <AchievementUnlock achievement={unlockedAchievement} onClose={() => setUnlockedAchievement(null)} />
        ) : null}

        <div className="mb-8">
          <h1 className="mb-2 bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-4xl font-bold text-transparent">
            EduTrackX Dashboard
          </h1>
          <p className="text-gray-600">Welcome back! Here's your academic overview</p>
          {analyzing ? (
            <div className="mt-2 flex items-center gap-2 text-sm text-purple-600">
              <div className="h-4 w-4 animate-spin rounded-full border-b-2 border-purple-600" />
              <span>Analyzing your performance...</span>
            </div>
          ) : null}
        </div>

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

        <div className="mb-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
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
          <div className="mb-6 flex items-center justify-between rounded-lg border-2 border-red-300 bg-red-100 p-4">
            <div className="flex items-center gap-3">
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

        <div className="mb-8 grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <PerformanceChart data={getPerformanceChartData()} title="Recent Performance Trend" type="area" />
          </div>
          <div>
            <UpcomingDeadlines deadlines={getUpcomingDeadlines()} subjects={scopedSubjects} />
          </div>
        </div>

        <div className="mb-8">
          <PredictiveFailurePanel profiles={subjectRiskProfiles} />
        </div>

        <div className="mb-8">
          <PeerBenchmark
            currentEmail={studentEmail}
            subjects={scopedSubjects}
            enrollments={enrollments}
            marks={marks}
            attendance={attendance}
          />
        </div>

        <div className="mb-8">
          <h2 className="mb-4 text-2xl font-bold">Subject Performance</h2>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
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
