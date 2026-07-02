import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Cpu, Eye, FileUp, MessageSquareText, Plus, Trash2 } from "lucide-react";
import { entities } from "@/api";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import AssignmentForm from "../components/assignments/AssignmentForm";
import AssignmentReviewDialog from "../components/assignments/AssignmentReviewDialog";
import ResultsDashboard from "../components/ai-grader/ResultsDashboard";
import { filterTeacherSubjects, normalizeId, useAcademicEntities } from "@/lib/portalData";
import { buildPendingReviewQueue } from "@/lib/teacherIntelligence";

export default function TeacherAssignments() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { subjects, assignments, gradingResults, assignmentSubmissions, marks } = useAcademicEntities();
  const [showForm, setShowForm] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState(null);
  const [selectedResult, setSelectedResult] = useState(null);
  const [selectedSubmission, setSelectedSubmission] = useState(null);
  const [queueFilter, setQueueFilter] = useState("all");

  const teacherSubjects = filterTeacherSubjects(subjects, user);
  const teacherSubjectIds = new Set(teacherSubjects.map((subject) => normalizeId(subject.id)));
  const teacherAssignments = assignments.filter((assignment) =>
    teacherSubjectIds.has(normalizeId(assignment.subject_id))
  );
  const teacherResults = gradingResults.filter((result) => teacherSubjectIds.has(normalizeId(result.subject_id)));
  const teacherSubmissions = assignmentSubmissions.filter((submission) =>
    teacherSubjectIds.has(normalizeId(submission.subject_id))
  );
  const pendingReviewQueue = buildPendingReviewQueue({
    teacherAssignments,
    teacherSubmissions,
    teacherSubjects,
  });
  const filteredQueue = pendingReviewQueue.filter((item) => {
    if (queueFilter === "all") return true;
    if (queueFilter === "high_priority") return item.priority === "high";
    return item.type === queueFilter;
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => entities.Assignment.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["assignments"] }),
  });

  const getAssessmentTypeLabel = (assignment) => {
    const value = String(assignment?.assessment_type || "assignment").toLowerCase();
    return value.charAt(0).toUpperCase() + value.slice(1);
  };

  const getSubmissionInsights = (assignmentId) => {
    const relatedSubmissions = teacherSubmissions.filter((submission) => submission.assignment_id === assignmentId);

    if (!relatedSubmissions.length) {
      return {
        averageDifficulty: null,
        averageTimeTaken: null,
      };
    }

    const difficultyRows = relatedSubmissions
      .map((submission) => Number(submission.difficulty_rating))
      .filter((value) => Number.isFinite(value));
    const timeRows = relatedSubmissions
      .map((submission) => Number(submission.time_taken_minutes))
      .filter((value) => Number.isFinite(value));

    return {
      averageDifficulty: difficultyRows.length
        ? (difficultyRows.reduce((sum, value) => sum + value, 0) / difficultyRows.length).toFixed(1)
        : null,
      averageTimeTaken: timeRows.length
        ? Math.round(timeRows.reduce((sum, value) => sum + value, 0) / timeRows.length)
        : null,
    };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-3xl font-bold text-transparent">
            Teacher Assignments
          </h1>
          <p className="mt-1 text-slate-600">Create assignments, manage due dates, and review AI grading results.</p>
        </div>
        <Button
          onClick={() => {
            setEditingAssignment(null);
            setShowForm(true);
          }}
        >
          <Plus className="mr-2 h-4 w-4" />
          New Assignment
        </Button>
      </div>

      {showForm ? (
        <AssignmentForm
          assignment={editingAssignment}
          subjects={teacherSubjects}
          onClose={() => {
            setShowForm(false);
            setEditingAssignment(null);
          }}
        />
      ) : null}

      {selectedSubmission ? (
        <AssignmentReviewDialog
          open={Boolean(selectedSubmission)}
          onOpenChange={(open) => {
            if (!open) {
              setSelectedSubmission(null);
            }
          }}
          submission={selectedSubmission}
          assignment={teacherAssignments.find((item) => item.id === selectedSubmission.assignment_id) || null}
          subject={teacherSubjects.find((item) => normalizeId(item.id) === normalizeId(selectedSubmission.subject_id)) || null}
          marks={marks}
          reviewer={user}
        />
      ) : null}

      <Card className="bg-white/80 backdrop-blur-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-amber-600" />
            Pending Review Queue
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {[
              ["all", "All"],
              ["ungraded", "Ungraded"],
              ["missing_work", "Missing Work"],
              ["resubmission", "Resubmissions"],
              ["high_priority", "High Priority"],
            ].map(([value, label]) => (
              <Button
                key={value}
                type="button"
                variant={queueFilter === value ? "default" : "outline"}
                size="sm"
                onClick={() => setQueueFilter(value)}
              >
                {label}
              </Button>
            ))}
          </div>

          {filteredQueue.length > 0 ? (
            filteredQueue.map((item) => (
              <div key={item.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-slate-900">{item.title}</p>
                      <Badge
                        className={
                          item.priority === "high" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"
                        }
                      >
                        {item.priority}
                      </Badge>
                      <Badge variant="outline" className="bg-slate-50">
                        {item.type.replace("_", " ")}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-slate-500">
                      {item.studentName} • {item.subjectName}
                    </p>
                    <p className="mt-2 text-sm text-slate-600">{item.meta}</p>
                  </div>
                  {item.submission ? (
                    <Button variant="outline" size="sm" onClick={() => setSelectedSubmission(item.submission)}>
                      Review Now
                    </Button>
                  ) : null}
                </div>
              </div>
            ))
          ) : (
            <p className="text-sm text-slate-500">No queue items match this filter right now.</p>
          )}
        </CardContent>
      </Card>

      <Card className="bg-white/80 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>Assignments</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {teacherAssignments.map((assignment) => {
            const gradingCount = teacherResults.filter((result) => result.assignment_id === assignment.id).length;
            const submissionCount = teacherSubmissions.filter((submission) => submission.assignment_id === assignment.id).length;
            const insights = getSubmissionInsights(assignment.id);

            return (
              <div key={assignment.id} className="rounded-2xl border border-slate-200 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900">{assignment.title}</p>
                    <p className="text-sm text-slate-500">
                      {teacherSubjects.find((subject) => subject.id === assignment.subject_id)?.name || "Unknown Subject"}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <Badge className="bg-indigo-100 text-indigo-700">{getAssessmentTypeLabel(assignment)}</Badge>
                    <Badge className="bg-blue-100 text-blue-700">{assignment.status}</Badge>
                  </div>
                </div>
                <p className="mt-3 text-sm text-slate-600 line-clamp-3">{assignment.description || "No description"}</p>
                <div className="mt-4 flex gap-4 text-xs text-slate-500">
                  <span>Due: {assignment.due_date || "N/A"}</span>
                  <span>Marks: {assignment.max_marks || "N/A"}</span>
                  <span>Submissions: {submissionCount}</span>
                  <span>AI results: {gradingCount}</span>
                </div>
                <div className="mt-2 flex gap-4 text-xs text-slate-500">
                  <span>Avg difficulty: {insights.averageDifficulty ? `${insights.averageDifficulty}/5` : "N/A"}</span>
                  <span>Avg time: {insights.averageTimeTaken ? `${insights.averageTimeTaken} min` : "N/A"}</span>
                </div>
                <div className="mt-4 flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingAssignment(assignment);
                      setShowForm(true);
                    }}
                  >
                    Edit
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => deleteMutation.mutate(assignment.id)}>
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete
                  </Button>
                </div>
              </div>
            );
          })}
          {teacherAssignments.length === 0 ? <p className="text-sm text-slate-500">No assignments yet.</p> : null}
        </CardContent>
      </Card>

      <Card className="bg-white/80 backdrop-blur-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileUp className="h-5 w-5 text-blue-600" />
            Student Submissions
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {teacherSubmissions.slice(0, 10).map((submission) => {
            const assignment = teacherAssignments.find((item) => item.id === submission.assignment_id);
            const reviewStatus = String(submission.review_status || "").toLowerCase();

            return (
              <div key={submission.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <p className="font-semibold text-slate-900">{assignment?.title || submission.assignment_title || "Unknown assignment"}</p>
                    <p className="text-sm text-slate-500">{submission.student_name || submission.student_email || "Unknown student"}</p>
                    <p className="mt-2 text-sm text-slate-600 line-clamp-2">
                      {submission.submission_text || submission.notes || "File upload submission"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={reviewStatus === "reviewed" ? "bg-emerald-100 text-emerald-700" : "bg-blue-100 text-blue-700"}>
                      {reviewStatus === "reviewed" ? "Reviewed" : reviewStatus || "pending"}
                    </Badge>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedSubmission(submission)}
                    >
                      <MessageSquareText className="mr-2 h-4 w-4" />
                      {reviewStatus === "reviewed" ? "Update Review" : "Review Submission"}
                    </Button>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
                  <span>Submitted: {submission.submitted_at ? new Date(submission.submitted_at).toLocaleDateString() : "N/A"}</span>
                  <span>Score: {submission.awarded_score ?? "Not graded"}</span>
                  <span>Difficulty: {submission.difficulty_rating ? `${submission.difficulty_rating}/5` : "N/A"}</span>
                  <span>Time: {submission.time_taken_minutes ? `${submission.time_taken_minutes} min` : "N/A"}</span>
                  {submission.file_name ? <span>File: {submission.file_name}</span> : null}
                </div>
              </div>
            );
          })}
          {teacherSubmissions.length === 0 ? <p className="text-sm text-slate-500">No submissions yet.</p> : null}
        </CardContent>
      </Card>

      <Card className="bg-white/80 backdrop-blur-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Cpu className="h-5 w-5 text-indigo-600" />
            AI Grading Results
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {teacherResults.slice(0, 8).map((result) => {
            const assignment = teacherAssignments.find((item) => item.id === result.assignment_id);
            return (
              <div key={result.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900">{assignment?.title || "Unknown assignment"}</p>
                    <p className="text-sm text-slate-500">{result.created_by || "Unknown student"}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className="bg-emerald-100 text-emerald-700">{result.total_score}%</Badge>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedResult(result)}
                    >
                      <Eye className="mr-2 h-4 w-4" />
                      View Details
                    </Button>
                  </div>
                </div>
                <p className="mt-2 text-sm text-slate-600 line-clamp-2">{result.overall_feedback}</p>
              </div>
            );
          })}
          {teacherResults.length === 0 ? <p className="text-sm text-slate-500">No AI grading results yet.</p> : null}
        </CardContent>
      </Card>

      {selectedResult ? (
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <CardTitle>Detailed AI Grading Result</CardTitle>
            <Button variant="outline" onClick={() => setSelectedResult(null)}>
              Close Details
            </Button>
          </CardHeader>
          <CardContent>
            <ResultsDashboard
              result={selectedResult}
              subjects={teacherSubjects}
              onNewSubmission={() => setSelectedResult(null)}
              actionLabel="Close Details"
            />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

