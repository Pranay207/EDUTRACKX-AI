import {
  calculateAttendancePercentage,
  calculateMarkPercentage,
  normalizeId,
  toNumber,
} from "@/lib/portalData";

function average(values = []) {
  if (!values.length) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function lower(value) {
  return String(value || "").trim().toLowerCase();
}

function averageOrZero(values = []) {
  return average(values) ?? 0;
}

export function buildRemedialGroups(students = []) {
  const groups = {
    foundation: {
      key: "foundation",
      title: "Foundation Recovery",
      description: "Students who need immediate concept rebuilding and close monitoring.",
      students: [],
    },
    guided: {
      key: "guided",
      title: "Guided Practice",
      description: "Students who understand some material but need structured reinforcement.",
      students: [],
    },
    watchlist: {
      key: "watchlist",
      title: "Watchlist",
      description: "Students who are mostly stable but have one emerging warning signal.",
      students: [],
    },
    advanced: {
      key: "advanced",
      title: "Exam Ready",
      description: "Students performing well and ready for challenge work or peer support.",
      students: [],
    },
  };

  students.forEach((student) => {
    const averageMarks = student.overallAverage ?? 0;
    const attendance = student.overallAttendance ?? 100;

    if (averageMarks < 45 || attendance < 60) {
      groups.foundation.students.push(student);
    } else if (averageMarks < 60 || attendance < 75) {
      groups.guided.students.push(student);
    } else if (averageMarks < 75 || attendance < 85) {
      groups.watchlist.students.push(student);
    } else {
      groups.advanced.students.push(student);
    }
  });

  return Object.values(groups);
}

export function buildStudentMomentum(students = []) {
  return students
    .map((student) => {
      const markPercentages = student.subjects
        .flatMap((row) => row.marks || [])
        .sort((left, right) => String(left.date || left.created_date || "").localeCompare(String(right.date || right.created_date || "")))
        .map((mark) => calculateMarkPercentage(mark));

      if (!markPercentages.length) {
        return {
          ...student,
          momentum: 0,
          label: "stable",
        };
      }

      const midpoint = Math.max(1, Math.floor(markPercentages.length / 2));
      const previousAverage = average(markPercentages.slice(0, midpoint)) ?? markPercentages[0] ?? 0;
      const currentAverage = average(markPercentages.slice(midpoint)) ?? markPercentages.at(-1) ?? 0;
      const momentum = currentAverage - previousAverage;

      let label = "stable";
      if (momentum >= 7) label = "improving";
      else if (momentum <= -7) label = "declining";

      return {
        ...student,
        momentum,
        label,
      };
    })
    .sort((left, right) => right.momentum - left.momentum);
}

export function buildTeacherActionQueue(students = []) {
  return students
    .map((student) => {
      const lowSubjects = student.subjects
        .filter((row) => (row.averageMarks ?? 100) < 60 || (row.attendancePercentage ?? 100) < 75)
        .sort((left, right) => {
          const leftRisk = (100 - (left.averageMarks ?? 100)) + (100 - (left.attendancePercentage ?? 100));
          const rightRisk = (100 - (right.averageMarks ?? 100)) + (100 - (right.attendancePercentage ?? 100));
          return rightRisk - leftRisk;
        });

      const topConcern = lowSubjects[0] || null;
      const recommendation = topConcern
        ? (topConcern.averageMarks ?? 100) < 50
          ? `Give ${student.studentName} a recovery task in ${topConcern.subject?.name || "the weakest subject"} and review basics in the next class.`
          : `Follow up with ${student.studentName} on attendance in ${topConcern.subject?.name || "this subject"} before the next session.`
        : `Keep ${student.studentName} challenged with extension work.`;

      const priorityScore = topConcern
        ? (100 - (topConcern.averageMarks ?? 100)) + (100 - (topConcern.attendancePercentage ?? 100))
        : 0;

      return {
        student,
        topConcern,
        recommendation,
        priorityScore,
      };
    })
    .sort((left, right) => right.priorityScore - left.priorityScore);
}

export function buildTopicMasteryHeatmap({
  gradingResults = [],
  teacherSubjectIds = [],
  subjects = [],
}) {
  const subjectIdSet = new Set(teacherSubjectIds.map(normalizeId));
  const topicMap = new Map();

  gradingResults
    .filter((result) => subjectIdSet.has(normalizeId(result.subject_id)))
    .forEach((result) => {
      const subjectName =
        subjects.find((subject) => normalizeId(subject.id) === normalizeId(result.subject_id))?.name || "Unknown Subject";

      (result.topic_performance || []).forEach((topicRow) => {
        const topicName = String(topicRow?.topic || "").trim();
        if (!topicName) return;

        const key = `${subjectName}::${topicName}`;
        const current = topicMap.get(key) || {
          key,
          subjectName,
          topic: topicName,
          scores: [],
        };

        current.scores.push(toNumber(topicRow?.score));
        topicMap.set(key, current);
      });
    });

  return [...topicMap.values()]
    .map((entry) => {
      const averageScore = average(entry.scores) ?? 0;

      return {
        ...entry,
        averageScore,
        level: averageScore >= 75 ? "strong" : averageScore >= 55 ? "watch" : "weak",
      };
    })
    .sort((left, right) => left.averageScore - right.averageScore);
}

export function buildParentMessageDraft(student, parentEmail, topConcern) {
  const subjectName = topConcern?.subject?.name || "classwork";
  const marks = topConcern?.averageMarks;
  const attendance = topConcern?.attendancePercentage;

  return {
    parent_email: parentEmail || "",
    subject: subjectName,
    message: `Hello, this is an update regarding ${student?.studentName || "your child"}. I wanted to share a quick progress note about ${subjectName}. Current performance is ${marks !== null && marks !== undefined ? `${marks.toFixed(1)}% average` : "still being tracked"} and attendance is ${attendance !== null && attendance !== undefined ? `${attendance.toFixed(1)}%` : "under review"}. I recommend a short check-in at home this week and extra revision support before the next assessment.`,
  };
}

export function filterTeacherScopedMessages(messages = [], teacherEmail = "") {
  const normalizedTeacher = lower(teacherEmail);
  return messages.filter((message) => lower(message.teacher_email || message.created_by) === normalizedTeacher);
}

export function buildClassPerformanceTimeline({
  teacherSubjects = [],
  marks = [],
  attendance = [],
  assignments = [],
  assignmentSubmissions = [],
}) {
  const subjectIdSet = new Set(teacherSubjects.map((subject) => normalizeId(subject.id)));
  const buckets = new Map();

  const ensureBucket = (dateKey) => {
    const current =
      buckets.get(dateKey) || {
        date: dateKey,
        markValues: [],
        attendanceValues: [],
        assignmentsTotal: 0,
        assignmentsCompleted: 0,
      };
    buckets.set(dateKey, current);
    return current;
  };

  marks
    .filter((mark) => subjectIdSet.has(normalizeId(mark.subject_id)))
    .forEach((mark) => {
      const dateKey = String(mark.date || mark.created_date || "").slice(0, 10);
      if (!dateKey) return;
      ensureBucket(dateKey).markValues.push(calculateMarkPercentage(mark));
    });

  attendance
    .filter((record) => subjectIdSet.has(normalizeId(record.subject_id)))
    .forEach((record) => {
      const dateKey = String(record.date || record.created_date || "").slice(0, 10);
      if (!dateKey) return;
      const presentLike = ["present", "late", "excused"].includes(lower(record.status)) ? 100 : 0;
      ensureBucket(dateKey).attendanceValues.push(presentLike);
    });

  assignments
    .filter((assignment) => subjectIdSet.has(normalizeId(assignment.subject_id)))
    .forEach((assignment) => {
      const dateKey = String(assignment.due_date || assignment.created_date || "").slice(0, 10);
      if (!dateKey) return;
      ensureBucket(dateKey).assignmentsTotal += 1;

      const relatedSubmissions = assignmentSubmissions.filter(
        (submission) => normalizeId(submission.assignment_id) === normalizeId(assignment.id)
      );
      const completedCount = relatedSubmissions.filter((submission) =>
        ["submitted", "reviewed", "resubmitted"].includes(lower(submission.status || submission.review_status))
      ).length;
      ensureBucket(dateKey).assignmentsCompleted += completedCount > 0 ? 1 : assignment.status === "completed" ? 1 : 0;
    });

  return [...buckets.values()]
    .sort((left, right) => left.date.localeCompare(right.date))
    .slice(-8)
    .map((bucket) => ({
      date: bucket.date,
      label: bucket.date.slice(5),
      averageMarks: Number(averageOrZero(bucket.markValues).toFixed(1)),
      attendanceRate: Number(averageOrZero(bucket.attendanceValues).toFixed(1)),
      assignmentCompletion:
        bucket.assignmentsTotal > 0
          ? Number(((bucket.assignmentsCompleted / bucket.assignmentsTotal) * 100).toFixed(1))
          : 0,
    }));
}

export function buildPendingReviewQueue({
  teacherAssignments = [],
  teacherSubmissions = [],
  teacherSubjects = [],
  today = new Date(),
}) {
  const subjectMap = new Map(teacherSubjects.map((subject) => [normalizeId(subject.id), subject]));
  const queue = [];
  const todayKey = today.toISOString().slice(0, 10);

  teacherSubmissions.forEach((submission) => {
    const assignment = teacherAssignments.find(
      (item) => normalizeId(item.id) === normalizeId(submission.assignment_id)
    );
    const reviewStatus = lower(submission.review_status);
    const status = lower(submission.status);

    if (reviewStatus === "pending" || reviewStatus === "resubmitted" || !reviewStatus) {
      queue.push({
        id: `submission-${submission.id}`,
        type: reviewStatus === "resubmitted" ? "resubmission" : "ungraded",
        priority: reviewStatus === "resubmitted" ? "high" : "medium",
        title: assignment?.title || submission.assignment_title || "Submission review",
        studentName: submission.student_name || submission.student_email || "Unknown student",
        subjectName: subjectMap.get(normalizeId(submission.subject_id))?.name || "Unknown Subject",
        meta:
          reviewStatus === "resubmitted"
            ? "Needs recheck after resubmission"
            : status === "submitted"
              ? "Awaiting grading"
              : "Awaiting review",
        submittedAt: submission.submitted_at || submission.created_date || "",
        submission,
      });
    }
  });

  teacherAssignments.forEach((assignment) => {
    const dueDate = String(assignment.due_date || "").slice(0, 10);
    const relatedSubmissions = teacherSubmissions.filter(
      (submission) => normalizeId(submission.assignment_id) === normalizeId(assignment.id)
    );
    const hasReviewedSubmission = relatedSubmissions.some(
      (submission) => lower(submission.review_status) === "reviewed"
    );

    if (dueDate && dueDate < todayKey && !relatedSubmissions.length) {
      queue.push({
        id: `missing-${assignment.id}`,
        type: "missing_work",
        priority: "high",
        title: assignment.title,
        studentName: "No submission received",
        subjectName: subjectMap.get(normalizeId(assignment.subject_id))?.name || "Unknown Subject",
        meta: `Past due since ${dueDate}`,
        submittedAt: dueDate,
        assignment,
      });
    } else if (dueDate && dueDate < todayKey && relatedSubmissions.length > 0 && !hasReviewedSubmission) {
      queue.push({
        id: `recheck-${assignment.id}`,
        type: "recheck",
        priority: "medium",
        title: assignment.title,
        studentName: `${relatedSubmissions.length} submission${relatedSubmissions.length === 1 ? "" : "s"}`,
        subjectName: subjectMap.get(normalizeId(assignment.subject_id))?.name || "Unknown Subject",
        meta: "Past due and still pending review",
        submittedAt: dueDate,
        assignment,
      });
    }
  });

  const priorityRank = { high: 2, medium: 1, low: 0 };
  return queue.sort((left, right) => {
    const priorityGap = (priorityRank[right.priority] || 0) - (priorityRank[left.priority] || 0);
    if (priorityGap !== 0) return priorityGap;
    return String(right.submittedAt || "").localeCompare(String(left.submittedAt || ""));
  });
}
