import {
  calculateAttendancePercentage,
  calculateAveragePercentage,
  calculateMarkPercentage,
  normalizeId,
} from "@/lib/portalData";
import { getUpcomingExamAssignments } from "@/lib/academicIntelligence";

function average(values = []) {
  if (!values.length) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function buildParentExamReadiness(child) {
  const exams = getUpcomingExamAssignments(child.childAssignments || []);

  return exams.map((exam) => {
    const subjectMarks = child.childMarks.filter((mark) => normalizeId(mark.subject_id) === normalizeId(exam.subject_id));
    const subjectAttendance = child.childAttendance.filter(
      (record) => normalizeId(record.subject_id) === normalizeId(exam.subject_id)
    );
    const subjectSessions = child.childStudySessions.filter(
      (session) => normalizeId(session.subject_id) === normalizeId(exam.subject_id)
    );

    const averageMarks = calculateAveragePercentage(subjectMarks);
    const attendance = calculateAttendancePercentage(subjectAttendance);
    const recentMarks = [...subjectMarks]
      .sort((left, right) => String(left.date || left.created_date || "").localeCompare(String(right.date || right.created_date || "")))
      .slice(-3)
      .map((mark) => calculateMarkPercentage(mark));
    const recentAverage = average(recentMarks);
    const weeklyStudyHours = subjectSessions.reduce((sum, session) => sum + Number(session.duration_minutes || 0), 0) / 60;

    const readinessScore = Math.min(
      100,
      Math.max(
        0,
        (averageMarks ?? 55) * 0.45 + (attendance ?? 70) * 0.2 + Math.min(weeklyStudyHours * 12, 25) + (recentAverage ?? 55) * 0.1
      )
    );

    return {
      exam,
      averageMarks,
      attendance,
      weeklyStudyHours,
      readinessScore,
      level: readinessScore >= 75 ? "ready" : readinessScore >= 55 ? "watch" : "urgent",
    };
  });
}

export function buildParentActionList({ child, examReadiness = [] }) {
  const actions = [];

  examReadiness
    .filter((item) => item.level !== "ready")
    .slice(0, 3)
    .forEach((item) => {
      actions.push({
        id: `exam-${item.exam.id}`,
        title: `Check in about ${item.exam.title}`,
        body: `Ask about the revision plan for ${item.exam.title} in ${item.exam.daysUntil} day${item.exam.daysUntil === 1 ? "" : "s"}.`,
        priority: item.level === "urgent" ? "high" : "medium",
      });
    });

  child.childAlerts
    .filter((alert) => !alert.is_dismissed)
    .slice(0, 2)
    .forEach((alert) => {
      actions.push({
        id: `alert-${alert.id}`,
        title: alert.title || "Follow up on an academic alert",
        body: alert.message || "A teacher or AI alert suggests your child needs support.",
        priority: alert.severity === "critical" ? "high" : "medium",
      });
    });

  const incompleteAssignments = child.childAssignments
    .filter((assignment) => assignment.status !== "completed")
    .slice(0, 2);

  incompleteAssignments.forEach((assignment) => {
    actions.push({
      id: `assignment-${assignment.id}`,
      title: `Ask about ${assignment.title}`,
      body: `This assignment is still not marked complete and is due on ${assignment.due_date || "an upcoming date"}.`,
      priority: "medium",
    });
  });

  return actions.slice(0, 5);
}

export function buildParentFriendlySummary({ child, averageMarks, attendancePercentage, examReadiness = [] }) {
  const urgentExam = examReadiness.find((item) => item.level === "urgent");
  const watchExam = examReadiness.find((item) => item.level === "watch");
  const activeAlertCount = child.childAlerts.filter((alert) => !alert.is_dismissed).length;

  if ((averageMarks ?? 0) >= 75 && (attendancePercentage ?? 0) >= 85 && !urgentExam && activeAlertCount === 0) {
    return "Your child appears to be in a healthy academic position right now. Attendance is stable, grades are holding up, and there are no urgent warning signals that need immediate action.";
  }

  if (urgentExam) {
    return `Your child may need extra support right now. The upcoming ${urgentExam.exam.title} is close, and current readiness in this subject looks low. A short conversation at home this week could make a real difference.`;
  }

  if (activeAlertCount > 0 || (attendancePercentage ?? 100) < 75) {
    return "There are early warning signs in attendance or overall consistency. This does not automatically mean failure, but it is a good moment to check routines, school attendance, and revision habits before things slip further.";
  }

  if (watchExam) {
    return `Your child is doing reasonably well overall, but one upcoming exam in ${watchExam.exam.title} deserves closer attention. A little extra structure at home could help turn this into a stronger outcome.`;
  }

  return "Your child is making progress, but a few areas would benefit from gentle follow-up at home. Use the action list below to focus on the most important next steps.";
}
