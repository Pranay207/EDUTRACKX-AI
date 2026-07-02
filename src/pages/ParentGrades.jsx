import React, { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { aiService } from "@/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/lib/AuthContext";
import {
  buildParentChildSnapshot,
  calculateAveragePercentage,
  calculateMarkPercentage,
  getLetterGrade,
  normalizeId,
  useAcademicEntities,
} from "@/lib/portalData";

function groupMarksByExamType(subjectMarks) {
  return Object.values(
    subjectMarks.reduce((groups, mark) => {
      const examType = String(mark.exam_type || "other").toLowerCase();
      const percentage = calculateMarkPercentage(mark);
      const existing = groups[examType] || {
        examType,
        count: 0,
        totalPercentage: 0,
      };

      existing.count += 1;
      existing.totalPercentage += percentage;
      groups[examType] = existing;

      return groups;
    }, {})
  ).map((group) => ({
    ...group,
    averagePercentage: group.count ? group.totalPercentage / group.count : 0,
  }));
}

function buildPredictionFallback(subject, subjectMarks) {
  const percentages = subjectMarks.map((mark) => calculateMarkPercentage(mark));
  const average = percentages.length
    ? percentages.reduce((sum, percentage) => sum + percentage, 0) / percentages.length
    : 0;
  const latest = percentages.at(-1) ?? average;
  const first = percentages[0] ?? average;
  const trendDelta = latest - first;

  return {
    predicted_percentage: Number((average * 0.7 + latest * 0.3).toFixed(1)),
    predicted_grade: getLetterGrade(average),
    predicted_gpa: Number((Math.max(0, average / 10)).toFixed(1)),
    confidence: percentages.length >= 4 ? "high" : percentages.length >= 2 ? "medium" : "low",
    trend: trendDelta > 5 ? "improving" : trendDelta < -5 ? "declining" : "stable",
    recommendations: average >= 75
      ? [`Maintain the current study pace in ${subject.name}.`]
      : [`Increase focused revision for ${subject.name} before the next assessment.`],
    grade_targets: {
      for_a: "Aim for 90%+ in the next major assessment.",
      for_b: "Keep scores above 80% consistently.",
      for_c: "Avoid scores below 70% in upcoming tests.",
    },
    risk_level: average < 50 ? "high" : average < 65 ? "medium" : "low",
    summary: percentages.length
      ? `Current trend is ${trendDelta > 5 ? "improving" : trendDelta < -5 ? "declining" : "stable"} based on ${percentages.length} assessments.`
      : "Not enough marks yet for a strong prediction.",
  };
}

export default function ParentGrades() {
  const { user } = useAuth();
  const academic = useAcademicEntities();
  const child = buildParentChildSnapshot({ user, ...academic });
  const sortedSubjects = useMemo(
    () => [...child.childSubjects].sort((left, right) => String(left.name || "").localeCompare(String(right.name || ""))),
    [child.childSubjects]
  );

  const subjectPredictionsQuery = useQuery({
    queryKey: ["parent-grade-predictions", child.childEmail, child.childMarks.length],
    enabled: child.linked && sortedSubjects.length > 0,
    queryFn: async () => {
      const entries = await Promise.all(
        sortedSubjects.map(async (subject) => {
          const subjectMarks = child.childMarks.filter((mark) => normalizeId(mark.subject_id) === normalizeId(subject.id));

          if (!subjectMarks.length) {
            return [normalizeId(subject.id), null];
          }

          try {
            const prediction = await aiService.generateGradePrediction({
              childName: child.childName,
              subject: {
                name: subject.name,
                code: subject.code,
              },
              marks: subjectMarks.map((mark) => ({
                title: mark.title,
                exam_type: mark.exam_type,
                marks_obtained: mark.marks_obtained,
                max_marks: mark.max_marks,
                weightage: mark.weightage,
                date: mark.date,
              })),
            });

            return [normalizeId(subject.id), prediction];
          } catch {
            return [normalizeId(subject.id), buildPredictionFallback(subject, subjectMarks)];
          }
        })
      );

      return Object.fromEntries(entries);
    },
  });

  if (!child.linked) {
    return (
      <Card className="bg-white/80 p-12 text-center">
        <CardTitle>Parent Grades</CardTitle>
        <p className="mt-2 text-slate-600">Link a child to your account to view grades.</p>
      </Card>
    );
  }

  const subjectPredictions = subjectPredictionsQuery.data || {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-3xl font-bold text-transparent">
          Parent Grades
        </h1>
        <p className="mt-1 text-slate-600">Read-only grade trends, exam breakdowns, and current subject averages.</p>
      </div>

      {sortedSubjects.length === 0 ? (
        <Card className="bg-white/80 p-12 text-center">
          <CardTitle>No grade data available yet</CardTitle>
          <p className="mt-2 text-slate-600">
            The parent account is linked, but no child subjects are readable for this login right now.
          </p>
        </Card>
      ) : (
      <div className="grid gap-6 xl:grid-cols-2">
        {sortedSubjects.map((subject) => {
          const subjectMarks = child.childMarks.filter((mark) => normalizeId(mark.subject_id) === normalizeId(subject.id));
          const average = calculateAveragePercentage(subjectMarks);
          const trendData = [...subjectMarks]
            .sort((left, right) => String(left.date || left.created_date || "").localeCompare(String(right.date || right.created_date || "")))
            .map((mark) => ({
              name: mark.title,
              percentage: Number(calculateMarkPercentage(mark).toFixed(1)),
            }));
          const examBreakdown = groupMarksByExamType(subjectMarks);
          const prediction = subjectPredictions[normalizeId(subject.id)];

          return (
            <Card key={subject.id} className="bg-white/80 backdrop-blur-sm">
              <CardHeader>
                <div className="flex items-center justify-between gap-3">
                  <CardTitle>{subject.name}</CardTitle>
                  <Badge className="bg-blue-100 text-blue-700">
                    {average?.toFixed(1) || "0.0"}% - {getLetterGrade(average)}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-2xl border border-indigo-100 bg-gradient-to-r from-blue-50 to-indigo-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-slate-500">AI Grade Prediction</p>
                      <p className="text-xl font-bold text-slate-900">
                        {prediction?.predicted_grade || getLetterGrade(average)} ({prediction?.predicted_percentage?.toFixed?.(1) || average?.toFixed(1) || "0.0"}%)
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge className="bg-indigo-100 text-indigo-700">{prediction?.trend || "stable"}</Badge>
                      <Badge className="bg-slate-100 text-slate-700">
                        {prediction?.confidence || "low"} confidence
                      </Badge>
                    </div>
                  </div>
                  <p className="mt-3 text-sm text-slate-600">
                    {prediction?.summary || "Prediction will appear once more marks are available."}
                  </p>
                </div>

                <div className="h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trendData}>
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis domain={[0, 100]} />
                      <Tooltip />
                      <Line type="monotone" dataKey="percentage" stroke="#4F46E5" strokeWidth={3} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                <div className="grid gap-3 md:grid-cols-3">
                  {examBreakdown.map((exam) => (
                    <div key={exam.examType} className="rounded-xl border border-slate-200 p-3">
                      <p className="text-xs uppercase tracking-wide text-slate-500">{exam.examType}</p>
                      <p className="mt-1 text-lg font-semibold text-slate-900">{exam.averagePercentage.toFixed(1)}%</p>
                      <p className="text-xs text-slate-500">{exam.count} assessment{exam.count === 1 ? "" : "s"}</p>
                    </div>
                  ))}
                  {examBreakdown.length === 0 ? (
                    <p className="text-sm text-slate-500 md:col-span-3">No quiz, midterm, or final records yet.</p>
                  ) : null}
                </div>

                <div className="space-y-2">
                  {subjectMarks.map((mark) => (
                    <div key={mark.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
                      <div>
                        <p className="font-medium text-slate-900">{mark.title}</p>
                        <p className="text-xs text-slate-500 capitalize">{mark.exam_type}</p>
                      </div>
                      <Badge variant="outline">
                        {mark.marks_obtained}/{mark.max_marks} - {calculateMarkPercentage(mark).toFixed(1)}%
                      </Badge>
                    </div>
                  ))}
                  {subjectMarks.length === 0 ? <p className="text-sm text-slate-500">No marks for this subject yet.</p> : null}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
      )}
    </div>
  );
}

