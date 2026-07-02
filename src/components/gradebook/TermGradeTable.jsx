import React from "react";
import { Badge } from "@/components/ui/badge";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";

const SUBJECT_COLORS = ["#3B82F6", "#10B981", "#EF4444", "#8B5CF6", "#F59E0B", "#06B6D4"];

function toNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function getMarkPercentage(mark) {
  const maxMarks = toNumber(mark?.max_marks);
  if (!maxMarks) return 0;
  return (toNumber(mark?.marks_obtained) / maxMarks) * 100;
}

function getLetterGrade(percentage) {
  if (percentage >= 90) return "O";
  if (percentage >= 80) return "A+";
  if (percentage >= 70) return "A";
  if (percentage >= 60) return "B+";
  if (percentage >= 55) return "B";
  if (percentage >= 50) return "C";
  if (percentage >= 45) return "D";
  return "F";
}

function getGPAPoints(percentage) {
  if (percentage >= 90) return 10;
  if (percentage >= 80) return 9;
  if (percentage >= 70) return 8;
  if (percentage >= 60) return 7;
  if (percentage >= 55) return 6;
  if (percentage >= 50) return 5;
  if (percentage >= 45) return 4;
  return 0;
}

function getGradeColor(percentage) {
  if (percentage >= 90) return "border-green-200 bg-green-100 text-green-700";
  if (percentage >= 80) return "border-blue-200 bg-blue-100 text-blue-700";
  if (percentage >= 70) return "border-yellow-200 bg-yellow-100 text-yellow-700";
  if (percentage >= 50) return "border-orange-200 bg-orange-100 text-orange-700";
  return "border-red-200 bg-red-100 text-red-700";
}

function getTrendIcon(percentage) {
  if (percentage >= 80) return <TrendingUp className="h-3.5 w-3.5 text-green-600" />;
  if (percentage < 60) return <TrendingDown className="h-3.5 w-3.5 text-red-600" />;
  return <Minus className="h-3.5 w-3.5 text-slate-400" />;
}

function formatDate(value) {
  if (!value) return "N/A";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "N/A";

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getSubjectSummary(subjectMarks) {
  if (subjectMarks.length === 0) {
    return {
      averagePercentage: null,
      totalScore: 0,
      totalMax: 0,
      totalWeightage: 0,
      letterGrade: "N/A",
      gpaPoints: null,
    };
  }

  const weightedScore = subjectMarks.reduce((sum, mark) => {
    const weight = toNumber(mark.weightage, 0);
    return sum + getMarkPercentage(mark) * weight;
  }, 0);

  const totalWeight = subjectMarks.reduce((sum, mark) => sum + toNumber(mark.weightage, 0), 0);
  const averagePercentage =
    totalWeight > 0
      ? weightedScore / totalWeight
      : subjectMarks.reduce((sum, mark) => sum + getMarkPercentage(mark), 0) / subjectMarks.length;

  const totalScore = subjectMarks.reduce((sum, mark) => sum + toNumber(mark.marks_obtained, 0), 0);
  const totalMax = subjectMarks.reduce((sum, mark) => sum + toNumber(mark.max_marks, 0), 0);
  const totalWeightage = subjectMarks.reduce((sum, mark) => sum + toNumber(mark.weightage, 0), 0);

  return {
    averagePercentage,
    totalScore,
    totalMax,
    totalWeightage,
    letterGrade: getLetterGrade(averagePercentage),
    gpaPoints: getGPAPoints(averagePercentage),
  };
}

export default function TermGradeTable({ enrollments, subjects, marks }) {
  const visibleEnrollments = enrollments
    .filter((enrollment) => enrollment.status !== "dropped")
    .sort((left, right) => {
      const leftSubject = subjects.find((subject) => subject.id === left.subject_id);
      const rightSubject = subjects.find((subject) => subject.id === right.subject_id);
      return (leftSubject?.name || "").localeCompare(rightSubject?.name || "");
    });

  return (
    <div className="space-y-5">
      {visibleEnrollments.map((enrollment, index) => {
        const subject = subjects.find((entry) => entry.id === enrollment.subject_id);
        if (!subject) return null;

        const subjectMarks = marks
          .filter((mark) => mark.subject_id === subject.id)
          .sort((left, right) => new Date(right.date || 0).getTime() - new Date(left.date || 0).getTime());
        const summary = getSubjectSummary(subjectMarks);
        const subjectColor = subject.color || SUBJECT_COLORS[index % SUBJECT_COLORS.length];

        return (
          <div key={enrollment.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col gap-4 border-b border-slate-200 bg-gradient-to-r from-slate-50 to-blue-50 px-4 py-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-3">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: subjectColor }} />
                <div>
                  <h4 className="font-semibold text-slate-900">{subject.name}</h4>
                  <p className="text-sm text-slate-500">
                    {subject.code || "No code"} - {toNumber(subject.credits, 0)} credits
                  </p>
                </div>
              </div>

              {summary.averagePercentage !== null ? (
                <div className="flex items-center gap-6 lg:gap-8">
                  <div className="text-right">
                    <div className="text-2xl font-bold text-slate-900">{summary.averagePercentage.toFixed(1)}%</div>
                    <div className="text-xs text-slate-500">Average</div>
                  </div>
                  <Badge variant="outline" className={getGradeColor(summary.averagePercentage)}>
                    {summary.letterGrade}
                  </Badge>
                  <div className="text-right">
                    <div className="text-xl font-bold text-purple-700">{summary.gpaPoints.toFixed(1)}</div>
                    <div className="text-xs text-slate-500">Grade Point</div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-300 px-4 py-3 text-sm text-slate-500">
                  Enrolled. No marks added yet.
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80">
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Assessment
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Type
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Score
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Percentage
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Weightage
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Grade
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Date
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {subjectMarks.length > 0 ? (
                    subjectMarks.map((mark, markIndex) => {
                      const percentage = getMarkPercentage(mark);
                      const grade = getLetterGrade(percentage);

                      return (
                        <tr
                          key={mark.id || `${subject.id}-${markIndex}`}
                          className={markIndex % 2 === 0 ? "bg-white" : "bg-slate-50/50"}
                        >
                          <td className="px-4 py-3 text-sm font-medium text-slate-900">
                            {mark.title || mark.name || `Assessment ${markIndex + 1}`}
                          </td>
                          <td className="px-4 py-3 text-sm text-slate-600">
                            <Badge variant="secondary" className="capitalize">
                              {mark.exam_type || "assessment"}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-center text-sm text-slate-700">
                            {toNumber(mark.marks_obtained, 0)}/{toNumber(mark.max_marks, 0)}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex items-center justify-center gap-1 text-sm font-semibold">
                              <span
                                className={
                                  percentage >= 80
                                    ? "text-green-600"
                                    : percentage >= 70
                                      ? "text-blue-600"
                                      : percentage >= 60
                                        ? "text-yellow-600"
                                        : "text-red-600"
                                }
                              >
                                {percentage.toFixed(1)}%
                              </span>
                              {getTrendIcon(percentage)}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center text-sm text-slate-600">
                            {toNumber(mark.weightage, 0)}%
                          </td>
                          <td className="px-4 py-3 text-center">
                            <Badge variant="outline" className={getGradeColor(percentage)}>
                              {grade}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-center text-sm text-slate-600">{formatDate(mark.date)}</td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="7" className="px-4 py-8 text-center text-sm text-slate-500">
                        No assessments have been added for this subject yet.
                      </td>
                    </tr>
                  )}
                </tbody>

                <tfoot>
                  <tr className="border-t border-slate-200 bg-slate-100/80">
                    <td colSpan="2" className="px-4 py-3 text-sm font-semibold text-slate-900">
                      Overall
                    </td>
                    <td className="px-4 py-3 text-center text-sm font-semibold text-slate-900">
                      {summary.averagePercentage !== null ? `${summary.totalScore}/${summary.totalMax}` : "N/A"}
                    </td>
                    <td className="px-4 py-3 text-center text-sm font-bold">
                      {summary.averagePercentage !== null ? (
                        <span
                          className={
                            summary.averagePercentage >= 80
                              ? "text-green-600"
                              : summary.averagePercentage >= 70
                                ? "text-blue-600"
                                : summary.averagePercentage >= 60
                                  ? "text-yellow-600"
                                  : "text-red-600"
                          }
                        >
                          {summary.averagePercentage.toFixed(1)}%
                        </span>
                      ) : (
                        <span className="text-slate-400">N/A</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center text-sm font-semibold text-slate-900">
                      {summary.averagePercentage !== null ? `${summary.totalWeightage}%` : "N/A"}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {summary.averagePercentage !== null ? (
                        <Badge variant="outline" className={getGradeColor(summary.averagePercentage)}>
                          {summary.letterGrade}
                        </Badge>
                      ) : (
                        <span className="text-sm text-slate-400">N/A</span>
                      )}
                    </td>
                    <td className="px-4 py-3" />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        );
      })}
    </div>
  );
}

