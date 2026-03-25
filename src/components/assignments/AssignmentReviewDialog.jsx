import React, { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { entities } from "@/api";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { FileText, Save } from "lucide-react";

function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

export default function AssignmentReviewDialog({
  open,
  onOpenChange,
  submission,
  assignment,
  subject,
  marks = [],
  reviewer,
}) {
  const queryClient = useQueryClient();
  const [awardedScore, setAwardedScore] = useState("");
  const [teacherFeedback, setTeacherFeedback] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const maxMarks = Number(assignment?.max_marks || 100);

  useEffect(() => {
    if (!open) return;
    setAwardedScore(
      submission?.awarded_score === null || submission?.awarded_score === undefined
        ? ""
        : String(submission.awarded_score)
    );
    setTeacherFeedback(submission?.teacher_feedback || "");
    setErrorMessage("");
  }, [open, submission]);

  const existingMark = useMemo(() => {
    if (!submission || !assignment) return null;
    const normalizedAssessmentType = String(assignment.assessment_type || "assignment").toLowerCase();
    return (
      marks.find((mark) => {
        const sameSubject = String(mark.subject_id || "") === String(submission.subject_id || "");
        const sameStudent = normalizeEmail(mark.student_email) === normalizeEmail(submission.student_email);
        const sameType = String(mark.exam_type || "").toLowerCase() === normalizedAssessmentType;
        const sameTitle = String(mark.title || "").trim() === String(assignment.title || "").trim();
        return sameSubject && sameStudent && sameType && sameTitle;
      }) || null
    );
  }, [assignment, marks, submission]);

  const reviewMutation = useMutation({
    mutationFn: async () => {
      if (!submission?.id || !assignment?.id || !subject?.id) {
        throw new Error("Submission details are missing.");
      }

      const parsedScore = Number(awardedScore);
      if (!Number.isFinite(parsedScore) || parsedScore < 0) {
        throw new Error("Enter a valid score before saving the review.");
      }

      if (parsedScore > maxMarks) {
        throw new Error(`Score cannot be greater than ${maxMarks}.`);
      }

      const reviewedAt = new Date().toISOString();
      const reviewPayload = {
        teacher_feedback: teacherFeedback.trim(),
        awarded_score: parsedScore,
        review_status: "reviewed",
        reviewed_at: reviewedAt,
        reviewed_by: reviewer?.email || reviewer?.full_name || "teacher",
      };

      await entities.AssignmentSubmission.update(submission.id, reviewPayload);

      const markPayload = {
        subject_id: subject.id,
        title: assignment.title,
        exam_type: String(assignment.assessment_type || "assignment").toLowerCase(),
        marks_obtained: parsedScore,
        max_marks: maxMarks,
        weightage: 10,
        date: reviewedAt.split("T")[0],
        notes: teacherFeedback.trim(),
        student_email: submission.student_email || "",
        student_name: submission.student_name || "",
      };

      if (existingMark?.id) {
        await entities.Mark.update(existingMark.id, markPayload);
      } else {
        await entities.Mark.create(markPayload);
      }
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["assignment-submissions"] }),
        queryClient.invalidateQueries({ queryKey: ["marks"] }),
      ]);
      onOpenChange(false);
    },
    onError: (error) => {
      setErrorMessage(error?.message || "Unable to save the review right now.");
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl bg-white">
        <DialogHeader>
          <DialogTitle>Review Submission</DialogTitle>
          <DialogDescription>
            Review the submitted work for <span className="font-semibold text-slate-900">{assignment?.title}</span>.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {errorMessage ? (
            <Alert variant="destructive">
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}

          <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-2">
            <div>
              <p className="text-sm text-slate-500">Student</p>
              <p className="font-semibold text-slate-900">{submission?.student_name || submission?.student_email}</p>
              <p className="text-sm text-slate-600">{submission?.student_email || "No email provided"}</p>
            </div>
            <div className="md:text-right">
              <p className="text-sm text-slate-500">Subject</p>
              <p className="font-semibold text-slate-900">{subject?.name || "Unknown Subject"}</p>
              <Badge className="mt-2 bg-blue-100 text-blue-700">
                {submission?.review_status || "pending"}
              </Badge>
            </div>
          </div>

          {submission?.submission_text ? (
            <div className="space-y-2">
              <Label>Submission Text</Label>
              <div className="max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                {submission.submission_text}
              </div>
            </div>
          ) : null}

          {submission?.file_name ? (
            <div className="space-y-2">
              <Label>Uploaded File</Label>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center gap-2 text-sm text-slate-700">
                  <FileText className="h-4 w-4 text-indigo-500" />
                  <span>{submission.file_name}</span>
                </div>
                {submission?.file_data_url ? (
                  <a
                    href={submission.file_data_url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex text-sm font-medium text-indigo-600 hover:text-indigo-700"
                  >
                    Open uploaded file
                  </a>
                ) : null}
              </div>
            </div>
          ) : null}

          {submission?.notes ? (
            <div className="space-y-2">
              <Label>Student Note</Label>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                {submission.notes}
              </div>
            </div>
          ) : null}

          <div className="grid gap-4 md:grid-cols-[180px_1fr]">
            <div className="space-y-2">
              <Label htmlFor="awardedScore">Awarded Score</Label>
              <Input
                id="awardedScore"
                type="number"
                min="0"
                max={maxMarks}
                step="0.01"
                value={awardedScore}
                onChange={(event) => setAwardedScore(event.target.value)}
                placeholder={`Out of ${maxMarks}`}
              />
              <p className="text-xs text-slate-500">Max marks: {maxMarks}</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="teacherFeedback">Teacher Feedback</Label>
              <Textarea
                id="teacherFeedback"
                value={teacherFeedback}
                onChange={(event) => setTeacherFeedback(event.target.value)}
                placeholder="Share feedback for the student and save the mark."
                className="min-h-[140px]"
              />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => reviewMutation.mutate()}
            disabled={reviewMutation.isPending}
            className="bg-gradient-to-r from-blue-600 to-indigo-600"
          >
            <Save className="mr-2 h-4 w-4" />
            {reviewMutation.isPending ? "Saving Review..." : "Save Review & Update Mark"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
