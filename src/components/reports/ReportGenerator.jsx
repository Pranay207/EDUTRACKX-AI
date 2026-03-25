import React, { useState } from "react";
import * as aiService from "@/api/aiService";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Brain, X, Loader2, Sparkles } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function ReportGenerator({ 
  terms, 
  subjects, 
  marks, 
  enrollments, 
  studySessions, 
  assignments,
  attendance,
  onReportGenerated, 
  onClose 
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [options, setOptions] = useState({
    term_id: "all",
    include_gpa_projection: true,
    include_study_habits: true,
    include_course_recommendations: true,
    detail_level: "comprehensive"
  });

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);

    try {
      // Filter data based on selected term
      const filteredMarks = options.term_id === "all" 
        ? marks 
        : marks.filter(m => {
            const subject = subjects.find(s => s.id === m.subject_id);
            if (!subject) return false;
            const enrollment = enrollments.find(e => 
              e.subject_id === subject.id && e.term_id === options.term_id
            );
            return !!enrollment;
          });

      const filteredEnrollments = options.term_id === "all"
        ? enrollments
        : enrollments.filter(e => e.term_id === options.term_id);

      // Prepare comprehensive data for AI
      const academicData = {
        subjects: subjects.map(subject => {
          const subjectMarks = filteredMarks.filter(m => m.subject_id === subject.id);
          const subjectStudy = studySessions.filter(s => s.subject_id === subject.id);
          const subjectAssignments = assignments.filter(a => a.subject_id === subject.id);
          const subjectAttendance = attendance.filter(a => a.subject_id === subject.id);
          
          const avgScore = subjectMarks.length > 0
            ? subjectMarks.reduce((sum, m) => sum + (m.marks_obtained / m.max_marks * 100), 0) / subjectMarks.length
            : 0;

          const totalStudyTime = subjectStudy.reduce((sum, s) => sum + (s.duration_minutes || 0), 0);
          
          const completedAssignments = subjectAssignments.filter(a => a.status === "completed").length;
          const totalAssignments = subjectAssignments.length;

          const attendanceRate = subjectAttendance.length > 0
            ? (subjectAttendance.filter(a => a.status === "present" || a.status === "late").length / subjectAttendance.length * 100)
            : 0;

          return {
            name: subject.name,
            code: subject.code,
            credits: subject.credits,
            teacher: subject.teacher,
            avgScore: avgScore.toFixed(1),
            assessmentCount: subjectMarks.length,
            studyHours: (totalStudyTime / 60).toFixed(1),
            assignmentCompletion: totalAssignments > 0 ? ((completedAssignments / totalAssignments) * 100).toFixed(1) : "N/A",
            attendanceRate: attendanceRate.toFixed(1),
            recentScores: subjectMarks.slice(0, 5).map(m => ((m.marks_obtained / m.max_marks) * 100).toFixed(1))
          };
        }),
        overall: {
          totalSubjects: subjects.length,
          totalAssessments: filteredMarks.length,
          avgPerformance: filteredMarks.length > 0
            ? (filteredMarks.reduce((sum, m) => sum + (m.marks_obtained / m.max_marks * 100), 0) / filteredMarks.length).toFixed(1)
            : 0,
          totalStudyHours: Math.floor(studySessions.reduce((sum, s) => sum + (s.duration_minutes || 0), 0) / 60),
          avgAttendance: attendance.length > 0
            ? ((attendance.filter(a => a.status === "present" || a.status === "late").length / attendance.length) * 100).toFixed(1)
            : 0,
          completedAssignments: assignments.filter(a => a.status === "completed").length,
          totalAssignments: assignments.length
        },
        termInfo: options.term_id !== "all" 
          ? terms.find(t => t.id === options.term_id)?.name 
          : "All Terms"
      };

      // Generate comprehensive AI report
      const result = await aiService.generateAcademicReport({
        ...academicData,
        options,
      });

      // Add metadata
      const report = {
        ...result,
        generated_date: new Date().toISOString(),
        term_filter: options.term_id,
        academic_data: academicData
      };

      onReportGenerated(report);
    } catch (err) {
      console.error("Report generation error:", err);
      setError("Failed to generate report. Please try again.");
    }

    setLoading(false);
  };

  return (
    <Card className="fixed inset-4 md:inset-auto md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-full md:max-w-2xl z-50 bg-white shadow-2xl overflow-auto max-h-[90vh]">
      <CardHeader className="border-b bg-gradient-to-r from-purple-50 to-blue-50">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Brain className="w-6 h-6 text-purple-600" />
            Generate Progress Report
          </CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="pt-6 space-y-6">
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Alert className="bg-purple-50 border-purple-200">
          <Sparkles className="w-4 h-4 text-purple-600" />
          <AlertDescription className="text-purple-900">
            <strong>AI-Powered Analysis:</strong> Your report will include personalized insights based on your complete academic data.
          </AlertDescription>
        </Alert>

        {/* Term Selection */}
        <div className="space-y-2">
          <Label>Report Period</Label>
          <Select value={options.term_id} onValueChange={(value) => setOptions({...options, term_id: value})}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Terms (Comprehensive)</SelectItem>
              {terms.map(term => (
                <SelectItem key={term.id} value={term.id}>
                  {term.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Detail Level */}
        <div className="space-y-2">
          <Label>Detail Level</Label>
          <Select value={options.detail_level} onValueChange={(value) => setOptions({...options, detail_level: value})}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="summary">Summary (Quick Overview)</SelectItem>
              <SelectItem value="standard">Standard (Detailed Analysis)</SelectItem>
              <SelectItem value="comprehensive">Comprehensive (In-Depth Report)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Include Options */}
        <div className="space-y-3">
          <Label>Include in Report:</Label>
          
          <div className="flex items-center space-x-2">
            <Checkbox 
              id="gpa"
              checked={options.include_gpa_projection}
              onCheckedChange={(checked) => setOptions({...options, include_gpa_projection: checked})}
            />
            <label htmlFor="gpa" className="text-sm cursor-pointer">
              GPA Projections & Predictions
            </label>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox 
              id="study"
              checked={options.include_study_habits}
              onCheckedChange={(checked) => setOptions({...options, include_study_habits: checked})}
            />
            <label htmlFor="study" className="text-sm cursor-pointer">
              Study Habits Analysis & Recommendations
            </label>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox 
              id="courses"
              checked={options.include_course_recommendations}
              onCheckedChange={(checked) => setOptions({...options, include_course_recommendations: checked})}
            />
            <label htmlFor="courses" className="text-sm cursor-pointer">
              Future Course Selection Guidance
            </label>
          </div>
        </div>

        {loading && (
          <div className="text-center py-8">
            <Loader2 className="w-12 h-12 mx-auto mb-4 text-purple-600 animate-spin" />
            <p className="text-slate-600 mb-2">Analyzing your academic data...</p>
            <p className="text-xs text-slate-500">This may take 30-60 seconds</p>
          </div>
        )}
      </CardContent>

      <CardFooter className="border-t flex justify-between">
        <Button variant="outline" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button
          onClick={handleGenerate}
          disabled={loading}
          className="bg-gradient-to-r from-purple-600 to-blue-600"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Generating...
            </>
          ) : (
            <>
              <Brain className="w-4 h-4 mr-2" />
              Generate Report
            </>
          )}
        </Button>
      </CardFooter>
    </Card>
  );
}
