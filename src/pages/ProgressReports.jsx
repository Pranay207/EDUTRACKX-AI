import React, { useState } from "react";
import { entities, auth, appLogs } from "@/api";
import { useQuery } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  FileText, Brain, Download, Filter, TrendingUp, 
  Calendar, BookOpen, Target, Award, Sparkles
} from "lucide-react";
import ReportGenerator from "../components/reports/ReportGenerator";
import ReportViewer from "../components/reports/ReportViewer";

export default function ProgressReports() {
  const [showGenerator, setShowGenerator] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);
  const [filterTerm, setFilterTerm] = useState("all");
  const [filterSubject, setFilterSubject] = useState("all");

  const { data: terms = [] } = useQuery({
    queryKey: ['terms'],
    queryFn: () => entities.Term.list('-start_date'),
    initialData: [],
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ['subjects'],
    queryFn: () => entities.Subject.list(),
    initialData: [],
  });

  const { data: marks = [] } = useQuery({
    queryKey: ['marks'],
    queryFn: () => entities.Mark.list('-date'),
    initialData: [],
  });

  const { data: enrollments = [] } = useQuery({
    queryKey: ['enrollments'],
    queryFn: () => entities.Enrollment.list(),
    initialData: [],
  });

  const { data: studySessions = [] } = useQuery({
    queryKey: ['study-sessions'],
    queryFn: () => entities.StudySession.list('-date'),
    initialData: [],
  });

  const { data: assignments = [] } = useQuery({
    queryKey: ['assignments'],
    queryFn: () => entities.Assignment.list(),
    initialData: [],
  });

  const { data: attendance = [] } = useQuery({
    queryKey: ['attendance'],
    queryFn: () => entities.AttendanceRecord.list('-date'),
    initialData: [],
  });

  // Calculate summary statistics
  const calculateStats = () => {
    const totalSubjects = subjects.length;
    const totalAssessments = marks.length;
    
    const avgPerformance = marks.length > 0
      ? marks.reduce((sum, m) => sum + (m.marks_obtained / m.max_marks * 100), 0) / marks.length
      : 0;

    const totalStudyHours = Math.floor(
      studySessions.reduce((sum, s) => sum + (s.duration_minutes || 0), 0) / 60
    );

    const attendanceRate = attendance.length > 0
      ? (attendance.filter(a => a.status === "present" || a.status === "late").length / attendance.length * 100)
      : 0;

    return {
      totalSubjects,
      totalAssessments,
      avgPerformance: avgPerformance.toFixed(1),
      totalStudyHours,
      attendanceRate: attendanceRate.toFixed(1)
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
${selectedReport.strengths.map(s => `- ${s}`).join('\n')}

AREAS FOR IMPROVEMENT:
${selectedReport.areas_for_improvement.map(a => `- ${a}`).join('\n')}

RECOMMENDATIONS:
${selectedReport.recommendations.map((r, i) => `${i + 1}. ${r}`).join('\n')}
    `.trim();

    const blob = new Blob([reportText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Progress_Report_${new Date().toISOString().split('T')[0]}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
            Progress Reports
          </h1>
          <p className="text-gray-600 mt-1">AI-powered comprehensive academic performance analysis</p>
        </div>
        <div className="flex gap-3">
          {selectedReport && (
            <Button
              onClick={exportReport}
              variant="outline"
              className="border-purple-300 text-purple-700 hover:bg-purple-50"
            >
              <Download className="w-4 h-4 mr-2" />
              Export Report
            </Button>
          )}
          <Button
            onClick={() => setShowGenerator(true)}
            className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
          >
            <Brain className="w-4 h-4 mr-2" />
            Generate New Report
          </Button>
        </div>
      </div>

      {/* Report Generator Modal */}
      {showGenerator && (
        <ReportGenerator
          terms={terms}
          subjects={subjects}
          marks={marks}
          enrollments={enrollments}
          studySessions={studySessions}
          assignments={assignments}
          attendance={attendance}
          onReportGenerated={(report) => {
            setSelectedReport(report);
            setShowGenerator(false);
          }}
          onClose={() => setShowGenerator(false)}
        />
      )}

      {/* Quick Stats Overview */}
      <div className="grid md:grid-cols-5 gap-4">
        <Card className="bg-gradient-to-br from-purple-50 to-blue-50 border-purple-200">
          <CardContent className="p-6 text-center">
            <BookOpen className="w-8 h-8 mx-auto mb-2 text-purple-600" />
            <p className="text-2xl font-bold text-purple-700">{stats.totalSubjects}</p>
            <p className="text-xs text-purple-600">Total Subjects</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-blue-50 to-cyan-50 border-blue-200">
          <CardContent className="p-6 text-center">
            <FileText className="w-8 h-8 mx-auto mb-2 text-blue-600" />
            <p className="text-2xl font-bold text-blue-700">{stats.totalAssessments}</p>
            <p className="text-xs text-blue-600">Assessments</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-200">
          <CardContent className="p-6 text-center">
            <TrendingUp className="w-8 h-8 mx-auto mb-2 text-green-600" />
            <p className="text-2xl font-bold text-green-700">{stats.avgPerformance}%</p>
            <p className="text-xs text-green-600">Avg Performance</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-orange-50 to-amber-50 border-orange-200">
          <CardContent className="p-6 text-center">
            <Target className="w-8 h-8 mx-auto mb-2 text-orange-600" />
            <p className="text-2xl font-bold text-orange-700">{stats.totalStudyHours}</p>
            <p className="text-xs text-orange-600">Study Hours</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-pink-50 to-rose-50 border-pink-200">
          <CardContent className="p-6 text-center">
            <Award className="w-8 h-8 mx-auto mb-2 text-pink-600" />
            <p className="text-2xl font-bold text-pink-700">{stats.attendanceRate}%</p>
            <p className="text-xs text-pink-600">Attendance</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      {selectedReport && (
        <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
          <CardContent className="p-4">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-slate-600" />
                <span className="text-sm font-medium text-slate-700">Filter Report:</span>
              </div>
              
              <Select value={filterTerm} onValueChange={setFilterTerm}>
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Terms</SelectItem>
                  {terms.map(term => (
                    <SelectItem key={term.id} value={term.id}>
                      {term.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={filterSubject} onValueChange={setFilterSubject}>
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Subjects</SelectItem>
                  {subjects.map(subject => (
                    <SelectItem key={subject.id} value={subject.id}>
                      {subject.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Badge variant="secondary" className="ml-auto">
                <Calendar className="w-3 h-3 mr-1" />
                Generated: {selectedReport?.generated_date ? 
                  new Date(selectedReport.generated_date).toLocaleDateString() : 
                  new Date().toLocaleDateString()}
              </Badge>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Report Viewer */}
      {selectedReport ? (
        <ReportViewer 
          report={selectedReport}
          subjects={subjects}
          terms={terms}
          filterTerm={filterTerm}
          filterSubject={filterSubject}
        />
      ) : (
        <Card className="p-12 text-center">
          <Sparkles className="w-16 h-16 mx-auto mb-4 text-purple-600" />
          <h3 className="text-xl font-semibold text-slate-900 mb-2">
            No Report Generated Yet
          </h3>
          <p className="text-slate-600 mb-6">
            Generate your first AI-powered progress report to get comprehensive insights into your academic performance
          </p>
          <Button
            onClick={() => setShowGenerator(true)}
            size="lg"
            className="bg-gradient-to-r from-purple-600 to-blue-600"
          >
            <Brain className="w-5 h-5 mr-2" />
            Generate Progress Report
          </Button>
        </Card>
      )}
    </div>
  );
}
