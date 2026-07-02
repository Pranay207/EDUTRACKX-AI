import React, { useMemo, useState } from "react";
import { entities } from "@/api";
import { useQuery } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  FileText, Brain, Download, Filter, TrendingUp,
  Calendar, BookOpen, Target, Award, Sparkles
} from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { normalizeId } from "@/lib/portalData";
import ReportGenerator from "../components/reports/ReportGenerator";
import ReportViewer from "../components/reports/ReportViewer";

function lower(value) {
  return String(value || "").trim().toLowerCase();
}

export default function ProgressReports() {
  const [showGenerator, setShowGenerator] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);
  const [filterTerm, setFilterTerm] = useState("all");
  const [filterSubject, setFilterSubject] = useState("all");
  const { user } = useAuth();
  const userEmail = lower(user?.email);

  const { data: terms = [] } = useQuery({
    queryKey: ["terms"],
    queryFn: () => entities.Term.list("-start_date"),
    initialData: [],
  });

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

  const { data: enrollments = [] } = useQuery({
    queryKey: ["enrollments"],
    queryFn: () => entities.Enrollment.list(),
    initialData: [],
  });

  const { data: studySessions = [] } = useQuery({
    queryKey: ["study-sessions"],
    queryFn: () => entities.StudySession.list("-date"),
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

  const enrolledSubjectIds = useMemo(
    () =>
      new Set(
        enrollments
          .filter((enrollment) => String(enrollment.status || "").toLowerCase() !== "dropped")
          .filter((enrollment) => lower(enrollment.student_email || enrollment.studentEmail || enrollment.created_by) === userEmail)
          .map((enrollment) => normalizeId(enrollment.subject_id))
      ),
    [enrollments, userEmail]
  );

  const visibleSubjects = useMemo(
    () => subjects.filter((subject) => enrolledSubjectIds.has(normalizeId(subject.id))),
    [subjects, enrolledSubjectIds]
  );

  const visibleMarks = useMemo(
    () =>
      marks.filter((mark) => {
        if (!enrolledSubjectIds.has(normalizeId(mark.subject_id))) {
          return false;
        }
        const owner = lower(mark.student_email || mark.studentEmail || mark.created_by);
        return !owner || owner === userEmail;
      }),
    [marks, enrolledSubjectIds, userEmail]
  );

  const visibleStudySessions = useMemo(
    () =>
      studySessions.filter((session) => {
        const owner = lower(session.student_email || session.studentEmail || session.created_by);
        if (owner) {
          return owner === userEmail;
        }
        return enrolledSubjectIds.has(normalizeId(session.subject_id));
      }),
    [studySessions, enrolledSubjectIds, userEmail]
  );

  const visibleAssignments = useMemo(
    () => assignments.filter((assignment) => enrolledSubjectIds.has(normalizeId(assignment.subject_id))),
    [assignments, enrolledSubjectIds]
  );

  const visibleAttendance = useMemo(
    () =>
      attendance.filter((record) => {
        if (!enrolledSubjectIds.has(normalizeId(record.subject_id))) {
          return false;
        }
        const owner = lower(record.student_email || record.studentEmail || record.created_by);
        return !owner || owner === userEmail;
      }),
    [attendance, enrolledSubjectIds, userEmail]
  );

  const visibleTerms = useMemo(() => {
    const termIds = new Set(
      enrollments
        .filter((enrollment) => String(enrollment.status || "").toLowerCase() !== "dropped")
        .filter((enrollment) => lower(enrollment.student_email || enrollment.studentEmail || enrollment.created_by) === userEmail)
        .map((enrollment) => normalizeId(enrollment.term_id))
    );
    return terms.filter((term) => termIds.has(normalizeId(term.id)));
  }, [enrollments, terms, userEmail]);

  const calculateStats = () => {
    const totalSubjects = visibleSubjects.length;
    const totalAssessments = visibleMarks.length;

    const avgPerformance = visibleMarks.length > 0
      ? visibleMarks.reduce((sum, mark) => sum + ((Number(mark.marks_obtained || 0) / Number(mark.max_marks || 1)) * 100), 0) / visibleMarks.length
      : 0;

    const totalStudyHours = Math.floor(
      visibleStudySessions.reduce((sum, session) => sum + Number(session.duration_minutes || 0), 0) / 60
    );

    const attendanceRate = visibleAttendance.length > 0
      ? (visibleAttendance.filter((record) => record.status === "present" || record.status === "late").length / visibleAttendance.length * 100)
      : 0;

    return {
      totalSubjects,
      totalAssessments,
      avgPerformance: avgPerformance.toFixed(1),
      totalStudyHours,
      attendanceRate: attendanceRate.toFixed(1),
    };
  };

  const stats = calculateStats();

  const exportReport = () => {
    if (!selectedReport) return;

    const reportText = `
ACADEMIC PROGRESS REPORT
Generated: ${new Date().toLocaleDateString()}

${selectedReport.summary}

OVERALL PERFORMANCE
GPA: ${selectedReport.overall_performance.current_gpa}
Predicted GPA: ${selectedReport.overall_performance.predicted_gpa}
Trend: ${selectedReport.overall_performance.trend}

STRENGTHS:
${selectedReport.strengths.map((item) => `- ${item}`).join("\n")}

AREAS FOR IMPROVEMENT:
${selectedReport.areas_for_improvement.map((item) => `- ${item}`).join("\n")}

RECOMMENDATIONS:
${selectedReport.recommendations.map((item, index) => `${index + 1}. ${item}`).join("\n")}
    `.trim();

    const blob = new Blob([reportText], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Progress_Report_${new Date().toISOString().split("T")[0]}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-3xl font-bold text-blue-700">Progress Reports</h1>
          <p className="mt-1 text-slate-600">AI-powered comprehensive academic performance analysis.</p>
        </div>
        <div className="flex gap-3">
          {selectedReport ? (
            <Button onClick={exportReport} variant="outline" className="border-blue-300 text-blue-700 hover:bg-blue-50">
              <Download className="mr-2 h-4 w-4" />
              Export Report
            </Button>
          ) : null}
          <Button onClick={() => setShowGenerator(true)} className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700">
            <Brain className="mr-2 h-4 w-4" />
            Generate New Report
          </Button>
        </div>
      </div>

      {showGenerator ? (
        <ReportGenerator
          terms={visibleTerms}
          subjects={visibleSubjects}
          marks={visibleMarks}
          enrollments={enrollments.filter((enrollment) => lower(enrollment.student_email || enrollment.studentEmail || enrollment.created_by) === userEmail)}
          studySessions={visibleStudySessions}
          assignments={visibleAssignments}
          attendance={visibleAttendance}
          onReportGenerated={(report) => {
            setSelectedReport(report);
            setShowGenerator(false);
          }}
          onClose={() => setShowGenerator(false)}
        />
      ) : null}

      <div className="grid gap-4 md:grid-cols-5">
        <Card className="border-blue-200 bg-gradient-to-br from-blue-50 to-indigo-50">
          <CardContent className="p-6 text-center">
            <BookOpen className="mx-auto mb-2 h-8 w-8 text-blue-600" />
            <p className="text-2xl font-bold text-blue-700">{stats.totalSubjects}</p>
            <p className="text-xs text-blue-600">Total Subjects</p>
          </CardContent>
        </Card>

        <Card className="border-cyan-200 bg-gradient-to-br from-cyan-50 to-blue-50">
          <CardContent className="p-6 text-center">
            <FileText className="mx-auto mb-2 h-8 w-8 text-cyan-600" />
            <p className="text-2xl font-bold text-cyan-700">{stats.totalAssessments}</p>
            <p className="text-xs text-cyan-600">Assessments</p>
          </CardContent>
        </Card>

        <Card className="border-emerald-200 bg-gradient-to-br from-emerald-50 to-green-50">
          <CardContent className="p-6 text-center">
            <TrendingUp className="mx-auto mb-2 h-8 w-8 text-emerald-600" />
            <p className="text-2xl font-bold text-emerald-700">{stats.avgPerformance}%</p>
            <p className="text-xs text-emerald-600">Avg Performance</p>
          </CardContent>
        </Card>

        <Card className="border-orange-200 bg-gradient-to-br from-orange-50 to-amber-50">
          <CardContent className="p-6 text-center">
            <Target className="mx-auto mb-2 h-8 w-8 text-orange-600" />
            <p className="text-2xl font-bold text-orange-700">{stats.totalStudyHours}</p>
            <p className="text-xs text-orange-600">Study Hours</p>
          </CardContent>
        </Card>

        <Card className="border-violet-200 bg-gradient-to-br from-violet-50 to-fuchsia-50">
          <CardContent className="p-6 text-center">
            <Award className="mx-auto mb-2 h-8 w-8 text-violet-600" />
            <p className="text-2xl font-bold text-violet-700">{stats.attendanceRate}%</p>
            <p className="text-xs text-violet-600">Attendance</p>
          </CardContent>
        </Card>
      </div>

      {selectedReport ? (
        <Card className="border-slate-200 bg-white/80 backdrop-blur-sm">
          <CardContent className="p-4">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <Filter className="h-4 w-4 text-slate-600" />
                <span className="text-sm font-medium text-slate-700">Filter Report:</span>
              </div>

              <Select value={filterTerm} onValueChange={setFilterTerm}>
                <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Terms</SelectItem>
                  {visibleTerms.map((term) => (
                    <SelectItem key={term.id} value={term.id}>{term.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={filterSubject} onValueChange={setFilterSubject}>
                <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Subjects</SelectItem>
                  {visibleSubjects.map((subject) => (
                    <SelectItem key={subject.id} value={subject.id}>{subject.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Badge variant="secondary" className="ml-auto">
                <Calendar className="mr-1 h-3 w-3" />
                Generated: {selectedReport?.generated_date ? new Date(selectedReport.generated_date).toLocaleDateString() : new Date().toLocaleDateString()}
              </Badge>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {selectedReport ? (
        <ReportViewer report={selectedReport} subjects={visibleSubjects} terms={visibleTerms} filterTerm={filterTerm} filterSubject={filterSubject} />
      ) : (
        <Card className="p-12 text-center">
          <Sparkles className="mx-auto mb-4 h-16 w-16 text-blue-600" />
          <h3 className="mb-2 text-xl font-semibold text-slate-900">No Report Generated Yet</h3>
          <p className="mb-6 text-slate-600">
            Generate your first AI-powered progress report to get comprehensive insights into your academic performance.
          </p>
          <Button onClick={() => setShowGenerator(true)} size="lg" className="bg-gradient-to-r from-blue-600 to-indigo-600">
            <Brain className="mr-2 h-5 w-5" />
            Generate Progress Report
          </Button>
        </Card>
      )}
    </div>
  );
}
