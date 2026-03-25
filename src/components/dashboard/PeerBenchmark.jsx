import React, { useMemo } from "react";
import { BarChart3, TrendingUp, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

function normalizeId(value) {
  return value === null || value === undefined ? "" : String(value);
}

function lower(value) {
  return String(value || "").trim().toLowerCase();
}

function toNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function getMarkPercentage(mark) {
  const maxMarks = toNumber(mark?.max_marks);
  if (!maxMarks) return 0;
  return (toNumber(mark?.marks_obtained) / maxMarks) * 100;
}

function getAttendancePercentage(records = []) {
  if (!records.length) return null;
  const positive = records.filter((record) =>
    ["present", "late", "excused"].includes(String(record?.status || "").toLowerCase())
  ).length;
  return (positive / records.length) * 100;
}

function average(values = []) {
  if (!values.length) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export default function PeerBenchmark({
  currentEmail = "",
  subjects = [],
  enrollments = [],
  marks = [],
  attendance = [],
}) {
  const benchmark = useMemo(() => {
    const normalizedEmail = lower(currentEmail);
    const activeSubjectIds = new Set(subjects.map((subject) => normalizeId(subject.id)));

    const studentMap = new Map();

    enrollments
      .filter((enrollment) => activeSubjectIds.has(normalizeId(enrollment.subject_id)))
      .forEach((enrollment) => {
        const email = lower(enrollment.student_email || enrollment.studentEmail || enrollment.created_by);
        if (!email) return;

        const current =
          studentMap.get(email) || {
            email,
            subjectIds: new Set(),
          };

        current.subjectIds.add(normalizeId(enrollment.subject_id));
        studentMap.set(email, current);
      });

    marks
      .filter((mark) => activeSubjectIds.has(normalizeId(mark.subject_id)))
      .forEach((mark) => {
        const email = lower(mark.student_email || mark.studentEmail || mark.created_by);
        if (!email) return;

        const current =
          studentMap.get(email) || {
            email,
            subjectIds: new Set(),
          };

        current.subjectIds.add(normalizeId(mark.subject_id));
        studentMap.set(email, current);
      });

    attendance
      .filter((record) => activeSubjectIds.has(normalizeId(record.subject_id)))
      .forEach((record) => {
        const email = lower(record.student_email || record.studentEmail || record.created_by);
        if (!email) return;

        const current =
          studentMap.get(email) || {
            email,
            subjectIds: new Set(),
          };

        current.subjectIds.add(normalizeId(record.subject_id));
        studentMap.set(email, current);
      });

    const rows = [...studentMap.values()].map((student) => {
      const studentMarks = marks.filter(
        (mark) =>
          lower(mark.student_email || mark.studentEmail || mark.created_by) === student.email &&
          activeSubjectIds.has(normalizeId(mark.subject_id))
      );
      const studentAttendance = attendance.filter(
        (record) =>
          lower(record.student_email || record.studentEmail || record.created_by) === student.email &&
          activeSubjectIds.has(normalizeId(record.subject_id))
      );

      const averageMarks = average(studentMarks.map(getMarkPercentage));
      const attendancePercentage = getAttendancePercentage(studentAttendance);
      const combinedScore = average(
        [averageMarks, attendancePercentage].filter((value) => value !== null && value !== undefined)
      );

      return {
        email: student.email,
        averageMarks,
        attendancePercentage,
        combinedScore: combinedScore ?? 0,
        subjectCount: student.subjectIds.size,
      };
    });

    const currentStudent = rows.find((row) => row.email === normalizedEmail) || null;
    const peerRows = rows
      .filter((row) => row.email !== normalizedEmail)
      .sort((left, right) => right.combinedScore - left.combinedScore);

    const topPeerAverage = average(peerRows.map((row) => row.combinedScore));
    const higherThanCount = peerRows.filter((row) => (currentStudent?.combinedScore ?? 0) >= row.combinedScore).length;
    const percentile = peerRows.length ? Math.round((higherThanCount / peerRows.length) * 100) : null;

    return {
      currentStudent,
      peerRows,
      topPeerAverage,
      percentile,
    };
  }, [attendance, currentEmail, enrollments, marks, subjects]);

  if (!benchmark.currentStudent || benchmark.peerRows.length === 0) {
    return (
      <Card className="bg-white/80 backdrop-blur-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-indigo-600" />
            Peer Benchmark
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-600">
            Anonymous peer benchmarking will appear once more students in your enrolled subjects have marks or attendance data.
          </p>
        </CardContent>
      </Card>
    );
  }

  const currentScore = benchmark.currentStudent.combinedScore;
  const peerAverage = benchmark.topPeerAverage ?? 0;
  const difference = currentScore - peerAverage;

  return (
    <Card className="bg-white/80 backdrop-blur-sm">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-indigo-600" />
              Peer Benchmark
            </CardTitle>
            <p className="mt-1 text-sm text-slate-500">
              Anonymous comparison against students taking the same subjects.
            </p>
          </div>
          {benchmark.percentile !== null ? (
            <Badge className="bg-indigo-100 text-indigo-700">Top {Math.max(1, 100 - benchmark.percentile)}%</Badge>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-sm text-slate-500">Your benchmark score</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{currentScore.toFixed(1)}%</p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-sm text-slate-500">Peer average</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{peerAverage.toFixed(1)}%</p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-sm text-slate-500">Position</p>
            <p className={`mt-1 text-2xl font-bold ${difference >= 0 ? "text-emerald-600" : "text-amber-600"}`}>
              {difference >= 0 ? "+" : ""}{difference.toFixed(1)}%
            </p>
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-medium text-slate-700">Combined academic standing</p>
            <p className="text-sm text-slate-500">Marks + attendance</p>
          </div>
          <Progress value={Math.max(0, Math.min(100, currentScore))} className="h-3" />
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="font-semibold text-slate-900">Anonymous classmates</p>
            <Badge variant="secondary" className="bg-slate-100 text-slate-700">
              {benchmark.peerRows.length} peers
            </Badge>
          </div>

          {benchmark.peerRows.slice(0, 5).map((peer, index) => (
            <div key={`${peer.email}-${index}`} className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <div>
                <p className="font-medium text-slate-900">Peer {index + 1}</p>
                <p className="text-xs text-slate-500">{peer.subjectCount} shared subjects</p>
              </div>
              <div className="text-right">
                <p className="font-semibold text-slate-900">{peer.combinedScore.toFixed(1)}%</p>
                <p className="text-xs text-slate-500">
                  {peer.averageMarks?.toFixed(1) ?? "N/A"}% marks • {peer.attendancePercentage?.toFixed(1) ?? "N/A"}% attendance
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-4 text-sm text-indigo-900">
          <TrendingUp className="mb-2 h-4 w-4" />
          {difference >= 0
            ? "You are currently performing above the peer average in your enrolled subjects."
            : "You are slightly below the current peer average. A focused push on your weaker subjects can close the gap quickly."}
        </div>
      </CardContent>
    </Card>
  );
}
