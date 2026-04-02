import {
  calculateAttendancePercentage,
  calculateAveragePercentage,
  calculateMarkPercentage,
  normalizeId,
  toNumber,
} from "@/lib/portalData";

const EXAM_TYPES = new Set(["exam", "midterm", "final", "test", "quiz"]);

function lower(value) {
  return String(value || "").trim().toLowerCase();
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function average(values = []) {
  if (!values.length) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function differenceInDays(dateA, dateB) {
  const utcA = Date.UTC(dateA.getFullYear(), dateA.getMonth(), dateA.getDate());
  const utcB = Date.UTC(dateB.getFullYear(), dateB.getMonth(), dateB.getDate());
  return Math.round((utcA - utcB) / (1000 * 60 * 60 * 24));
}

function parseDate(value) {
  const parsed = new Date(value || "");
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function buildRecentWindows(records = [], accessor) {
  const sorted = [...records]
    .filter((record) => parseDate(accessor(record)))
    .sort((left, right) => String(accessor(left) || "").localeCompare(String(accessor(right) || "")));

  if (!sorted.length) {
    return {
      current: [],
      previous: [],
    };
  }

  const midpoint = Math.max(1, Math.ceil(sorted.length / 2));
  return {
    previous: sorted.slice(0, midpoint),
    current: sorted.slice(midpoint),
  };
}

export function getUpcomingExamAssignments(assignments = [], today = new Date()) {
  return assignments
    .map((assignment) => {
      const dueDate = parseDate(assignment?.due_date);
      if (!dueDate) return null;

      const assessmentType = lower(assignment?.assessment_type);
      const title = lower(assignment?.title);
      const isExamLike =
        EXAM_TYPES.has(assessmentType) ||
        title.includes("exam") ||
        title.includes("midterm") ||
        title.includes("final") ||
        title.includes("test");

      if (!isExamLike) return null;

      const daysUntil = differenceInDays(dueDate, today);
      if (daysUntil < 0 || daysUntil > 30) return null;

      return {
        ...assignment,
        examDate: dueDate,
        daysUntil,
      };
    })
    .filter(Boolean)
    .sort((left, right) => left.examDate - right.examDate);
}

export function calculateSubjectDifficulty({
  subject,
  subjectMarks = [],
  subjectSessions = [],
  subjectSubmissions = [],
}) {
  const averagePercentage = calculateAveragePercentage(subjectMarks);
  const lowScorePenalty =
    averagePercentage === null
      ? 0.2
      : clamp((75 - averagePercentage) / 50, 0, 0.6);

  const averageDifficulty = average(
    subjectSubmissions
      .map((submission) => toNumber(submission?.difficulty_rating))
      .filter((value) => value > 0)
  );
  const difficultyPenalty =
    averageDifficulty === null ? 0.15 : clamp((averageDifficulty - 2.5) / 5, 0, 0.45);

  const averageTime = average(
    subjectSubmissions
      .map((submission) => toNumber(submission?.time_taken_minutes))
      .filter((value) => value > 0)
  );
  const timePenalty = averageTime ? clamp((averageTime - 60) / 240, 0, 0.3) : 0;

  const studyHours = subjectSessions.reduce((sum, session) => sum + toNumber(session?.duration_minutes), 0) / 60;
  const studyPenalty = clamp((4 - studyHours) / 8, 0, 0.25);

  const creditsBonus = clamp((toNumber(subject?.credits, 3) - 3) * 0.04, 0, 0.2);

  const difficultyScore = clamp(
    1.8 + lowScorePenalty + difficultyPenalty + timePenalty + studyPenalty + creditsBonus,
    1.5,
    5
  );

  return {
    difficultyScore,
    averageDifficulty,
    averageTime,
    studyHours,
  };
}

export function buildSubjectRiskProfiles({
  subjects = [],
  marks = [],
  attendance = [],
  studySessions = [],
  assignments = [],
  assignmentSubmissions = [],
  today = new Date(),
}) {
  const upcomingExams = getUpcomingExamAssignments(assignments, today);

  return subjects
    .map((subject) => {
      const subjectId = normalizeId(subject?.id);
      const subjectMarks = marks.filter((mark) => normalizeId(mark?.subject_id) === subjectId);
      const subjectAttendance = attendance.filter((record) => normalizeId(record?.subject_id) === subjectId);
      const subjectSessions = studySessions.filter((session) => normalizeId(session?.subject_id) === subjectId);
      const subjectSubmissions = assignmentSubmissions.filter(
        (submission) => normalizeId(submission?.subject_id) === subjectId
      );
      const subjectExams = upcomingExams.filter((assignment) => normalizeId(assignment?.subject_id) === subjectId);
      const nextExam = subjectExams[0] || null;

      const averageMarks = calculateAveragePercentage(subjectMarks);
      const attendancePercentage = calculateAttendancePercentage(subjectAttendance);
      const totalStudyHours = subjectSessions.reduce((sum, session) => sum + toNumber(session?.duration_minutes), 0) / 60;

      const markWindows = buildRecentWindows(subjectMarks, (mark) => mark?.date || mark?.created_date);
      const markTrend =
        markWindows.current.length && markWindows.previous.length
          ? average(markWindows.current.map(calculateMarkPercentage)) -
            average(markWindows.previous.map(calculateMarkPercentage))
          : 0;

      const sessionWindows = buildRecentWindows(subjectSessions, (session) => session?.date || session?.created_date);
      const currentStudyHours =
        sessionWindows.current.reduce((sum, session) => sum + toNumber(session?.duration_minutes), 0) / 60;
      const previousStudyHours =
        sessionWindows.previous.reduce((sum, session) => sum + toNumber(session?.duration_minutes), 0) / 60;
      const studyTrend = currentStudyHours - previousStudyHours;

      const attendanceWindows = buildRecentWindows(subjectAttendance, (record) => record?.date || record?.created_date);
      const currentAttendance = calculateAttendancePercentage(attendanceWindows.current);
      const previousAttendance = calculateAttendancePercentage(attendanceWindows.previous);
      const attendanceTrend =
        currentAttendance !== null && previousAttendance !== null ? currentAttendance - previousAttendance : 0;

      const dangerBreakdown = {
        marks:
          averageMarks === null
            ? 22
            : clamp(((70 - averageMarks) / 40) * 35, 0, 35),
        attendance:
          attendancePercentage === null
            ? 12
            : clamp(((80 - attendancePercentage) / 30) * 20, 0, 20),
        studyLoad: clamp(((6 - totalStudyHours) / 6) * 15, 0, 15),
        trend: clamp((Math.max(0, -markTrend) / 15) * 15 + (Math.max(0, -attendanceTrend) / 10) * 6, 0, 18),
        examPressure: nextExam ? clamp(((30 - nextExam.daysUntil) / 30) * 12, 2, 12) : 0,
      };

      const dangerScore = clamp(
        dangerBreakdown.marks +
          dangerBreakdown.attendance +
          dangerBreakdown.studyLoad +
          dangerBreakdown.trend +
          dangerBreakdown.examPressure,
        0,
        100
      );

      const predictedFinal = clamp(
        (averageMarks ?? 55) * 0.7 +
          (attendancePercentage ?? 70) * 0.15 +
          clamp(totalStudyHours * 6, 30, 90) * 0.15 +
          markTrend * 0.8,
        0,
        100
      );

      const riskLevel =
        dangerScore >= 75 ? "critical" : dangerScore >= 55 ? "high" : dangerScore >= 35 ? "medium" : "low";
      const failLikelihood = clamp(
        dangerScore * 0.65 + Math.max(0, 50 - predictedFinal) * 0.8,
        0,
        100
      );

      const dangerReasons = [
        averageMarks !== null && averageMarks < 60 ? `low marks average (${averageMarks.toFixed(1)}%)` : null,
        attendancePercentage !== null && attendancePercentage < 75
          ? `attendance slipping (${attendancePercentage.toFixed(1)}%)`
          : null,
        totalStudyHours < 4 ? `limited study time (${totalStudyHours.toFixed(1)}h logged)` : null,
        markTrend < -5 ? `recent marks trend is declining` : null,
        nextExam ? `${nextExam.daysUntil} day${nextExam.daysUntil === 1 ? "" : "s"} until ${nextExam.title}` : null,
      ].filter(Boolean);

      const difficulty = calculateSubjectDifficulty({
        subject,
        subjectMarks,
        subjectSessions,
        subjectSubmissions,
      });

      return {
        subject,
        subjectId,
        averageMarks,
        attendancePercentage,
        totalStudyHours,
        markTrend,
        attendanceTrend,
        studyTrend,
        predictedFinal,
        failLikelihood,
        dangerScore,
        dangerBreakdown,
        dangerReasons,
        riskLevel,
        nextExam,
        upcomingExams: subjectExams,
        marksCount: subjectMarks.length,
        difficultyScore: difficulty.difficultyScore,
        averageDifficulty: difficulty.averageDifficulty,
        averageTimeTaken: difficulty.averageTime,
      };
    })
    .sort((left, right) => right.dangerScore - left.dangerScore);
}

function minutesToTimeLabel(totalMinutes) {
  const safeMinutes = Math.max(0, totalMinutes);
  const hours = Math.floor(safeMinutes / 60);
  const minutes = safeMinutes % 60;
  const suffix = hours >= 12 ? "PM" : "AM";
  const normalizedHour = hours % 12 || 12;
  return `${normalizedHour}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

function getDailyCapacity(config, currentDate) {
  const isWeekend = [0, 6].includes(currentDate.getDay());
  const hours = isWeekend ? toNumber(config.weekendHours, 3) : toNumber(config.weekdayHours, 2);
  const startTime = isWeekend ? config.weekendStartTime || "09:00" : config.weekdayStartTime || "18:00";
  const [hourPart, minutePart] = startTime.split(":");
  return {
    isWeekend,
    minutes: Math.round(hours * 60),
    startMinutes: toNumber(hourPart, 18) * 60 + toNumber(minutePart, 0),
  };
}

function createSession(subjectProfile, sessionMinutes, startMinutes, indexWithinDay) {
  const endMinutes = startMinutes + sessionMinutes;
  const focus =
    subjectProfile.averageMarks !== null && subjectProfile.averageMarks < 60
      ? "Recovery block: revise core concepts and practice weak topics."
      : subjectProfile.nextExam
        ? `Exam push: prepare for ${subjectProfile.nextExam.title}.`
        : "Retention block: active recall and short practice set.";

  return {
    subject: subjectProfile.subject.name,
    subjectId: subjectProfile.subjectId,
    duration: sessionMinutes,
    priority:
      subjectProfile.dangerScore >= 70 ? "high" : subjectProfile.dangerScore >= 45 ? "medium" : "low",
    time: `${minutesToTimeLabel(startMinutes)} - ${minutesToTimeLabel(endMinutes)}`,
    focus,
    sessionIndex: indexWithinDay + 1,
  };
}

export function buildSmartExamSchedule({
  subjectProfiles = [],
  config,
  startDate = new Date(),
}) {
  const prioritizedSubjects = subjectProfiles
    .filter((profile) => profile.nextExam)
    .sort((left, right) => {
      if (left.nextExam.daysUntil !== right.nextExam.daysUntil) {
        return left.nextExam.daysUntil - right.nextExam.daysUntil;
      }
      return right.dangerScore - left.dangerScore;
    });

  const horizonDays = prioritizedSubjects.length
    ? Math.max(7, Math.min(28, prioritizedSubjects[prioritizedSubjects.length - 1].nextExam.daysUntil + 1))
    : 7;

  const weights = prioritizedSubjects.map((profile) => {
    const urgency = profile.nextExam ? clamp((31 - profile.nextExam.daysUntil) / 30, 0.2, 1.4) : 0.4;
    const weakness = clamp((100 - (profile.averageMarks ?? 55)) / 100, 0.2, 0.9);
    const difficulty = clamp(profile.difficultyScore / 5, 0.3, 1);
    const weight = urgency * 0.45 + weakness * 0.35 + difficulty * 0.2;

    return {
      ...profile,
      allocationWeight: weight,
    };
  });

  const totalWeight = weights.reduce((sum, profile) => sum + profile.allocationWeight, 0) || 1;
  const dailyPlans = [];

  for (let offset = 0; offset < horizonDays; offset += 1) {
    const currentDate = new Date(startDate);
    currentDate.setDate(startDate.getDate() + offset);
    const capacity = getDailyCapacity(config, currentDate);
    let remainingMinutes = capacity.minutes;
    let cursorMinutes = capacity.startMinutes;
    let sessionIndex = 0;

    const activeProfiles = weights.filter((profile) => !profile.nextExam || profile.nextExam.daysUntil >= offset);
    const sessions = [];

    while (remainingMinutes >= 40 && activeProfiles.length) {
      const selectedProfile = activeProfiles[sessionIndex % activeProfiles.length];
      const baseShare = remainingMinutes / Math.max(1, activeProfiles.length);
      const weightedMinutes = clamp(
        Math.round((selectedProfile.allocationWeight / totalWeight) * capacity.minutes),
        45,
        120
      );
      const sessionMinutes = clamp(Math.round(Math.min(baseShare, weightedMinutes) / 5) * 5, 45, 90);

      sessions.push(createSession(selectedProfile, sessionMinutes, cursorMinutes, sessionIndex));
      remainingMinutes -= sessionMinutes;
      cursorMinutes += sessionMinutes + 15;
      sessionIndex += 1;
    }

    dailyPlans.push({
      day: currentDate.toLocaleDateString(undefined, { weekday: "long" }),
      date: currentDate.toISOString().slice(0, 10),
      sessions,
      totalMinutes: sessions.reduce((sum, session) => sum + session.duration, 0),
    });
  }

  const totalHoursRecommended = Number(
    (dailyPlans.reduce((sum, day) => sum + day.totalMinutes, 0) / 60).toFixed(1)
  );

  const headlineSubjects = weights.slice(0, 3).map((profile) => profile.subject.name);

  return {
    weeklyGoal: headlineSubjects.length
      ? `Protect your next exams by focusing on ${headlineSubjects.join(", ")} first.`
      : "Keep your revision balanced across all active subjects.",
    totalHoursRecommended,
    dailyPlans,
    prioritizedSubjects: weights.map((profile) => ({
      subject: profile.subject.name,
      dangerScore: Math.round(profile.dangerScore),
      difficultyScore: Number(profile.difficultyScore.toFixed(1)),
      averageMarks: profile.averageMarks !== null ? Number(profile.averageMarks.toFixed(1)) : null,
      examTitle: profile.nextExam?.title || "Upcoming assessment",
      examDate: profile.nextExam?.due_date || null,
      daysUntil: profile.nextExam?.daysUntil ?? null,
      recommendedHours: Number(((profile.allocationWeight / totalWeight) * totalHoursRecommended).toFixed(1)),
    })),
    tips: [
      "Put the hardest or weakest subject into your first block of the day.",
      "Leave at least one light session or buffer block before each exam date.",
      "Use active recall in high-risk subjects before switching to notes review.",
    ],
  };
}
