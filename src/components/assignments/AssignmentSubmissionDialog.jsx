import React, { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Upload, FileText, Send } from "lucide-react";
import { entities } from "@/api";
import { useAuth } from "@/lib/AuthContext";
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

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Unable to read file."));
    reader.readAsDataURL(file);
  });
}

export default function AssignmentSubmissionDialog({
  open,
  onOpenChange,
  assignment,
  subject,
  existingSubmission,
}) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [submissionText, setSubmissionText] = useState("");
  const [notes, setNotes] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileName, setFileName] = useState("");
  const [difficultyRating, setDifficultyRating] = useState("3");
  const [timeTakenMinutes, setTimeTakenMinutes] = useState("60");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!open) return;
    setSubmissionText(existingSubmission?.submission_text || "");
    setNotes(existingSubmission?.notes || "");
    setSelectedFile(null);
    setFileName(existingSubmission?.file_name || "");
    setDifficultyRating(String(existingSubmission?.difficulty_rating || 3));
    setTimeTakenMinutes(
      existingSubmission?.time_taken_minutes === null || existingSubmission?.time_taken_minutes === undefined
        ? "60"
        : String(existingSubmission.time_taken_minutes)
    );
    setErrorMessage("");
  }, [open, existingSubmission]);

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!assignment?.id || !subject?.id) {
        throw new Error("Assignment details are missing.");
      }

      if (!submissionText.trim() && !selectedFile && !existingSubmission?.file_data_url) {
        throw new Error("Add a response or upload a file before submitting.");
      }

      const parsedDifficulty = Number(difficultyRating);
      if (!Number.isFinite(parsedDifficulty) || parsedDifficulty < 1 || parsedDifficulty > 5) {
        throw new Error("Difficulty rating must be between 1 and 5.");
      }

      const parsedTimeTaken = Number(timeTakenMinutes);
      if (!Number.isFinite(parsedTimeTaken) || parsedTimeTaken <= 0) {
        throw new Error("Enter a valid time taken in minutes.");
      }

      let fileDataUrl = existingSubmission?.file_data_url || "";
      let nextFileName = fileName;
      let fileType = existingSubmission?.file_type || "";

      if (selectedFile) {
        if (selectedFile.size > 2 * 1024 * 1024) {
          throw new Error("Please upload a file smaller than 2MB.");
        }
        fileDataUrl = await fileToDataUrl(selectedFile);
        nextFileName = selectedFile.name;
        fileType = selectedFile.type;
      }

      const payload = {
        assignment_id: assignment.id,
        subject_id: subject.id,
        assignment_title: assignment.title,
        student_email: user?.email || "",
        student_name: user?.full_name || user?.email?.split("@")[0] || "Student",
        submission_text: submissionText.trim(),
        file_name: nextFileName,
        file_type: fileType,
        file_data_url: fileDataUrl,
        notes: notes.trim(),
        difficulty_rating: parsedDifficulty,
        time_taken_minutes: parsedTimeTaken,
        status: "submitted",
        submitted_at: new Date().toISOString(),
      };

      if (existingSubmission?.id) {
        return entities.AssignmentSubmission.update(existingSubmission.id, {
          ...payload,
          review_status: existingSubmission.review_status === "reviewed" ? "resubmitted" : existingSubmission.review_status,
        });
      }

      return entities.AssignmentSubmission.create({
        ...payload,
        review_status: "pending",
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["assignment-submissions"] });
      onOpenChange(false);
    },
    onError: (error) => {
      setErrorMessage(error?.message || "Unable to submit assignment right now.");
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl bg-white">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5 text-blue-600" />
            Submit Assignment
          </DialogTitle>
          <DialogDescription>
            Upload your work for <span className="font-semibold text-slate-900">{assignment?.title}</span>.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {errorMessage ? (
            <Alert variant="destructive">
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="font-semibold text-slate-900">{assignment?.title}</p>
            <p className="text-sm text-slate-500">{subject?.name || "Unknown Subject"}</p>
            <p className="mt-2 text-sm text-slate-600">{assignment?.description || "No assignment description provided."}</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="submissionText">Answer / Submission Notes</Label>
            <Textarea
              id="submissionText"
              value={submissionText}
              onChange={(event) => setSubmissionText(event.target.value)}
              placeholder="Write your answer or add context for the uploaded file..."
              className="min-h-[180px]"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="assignmentFile">Upload File</Label>
            <Input
              id="assignmentFile"
              type="file"
              onChange={(event) => {
                const file = event.target.files?.[0] || null;
                setSelectedFile(file);
                setFileName(file?.name || existingSubmission?.file_name || "");
              }}
            />
            {fileName ? (
              <div className="flex items-center gap-2 text-sm text-slate-600">
                <FileText className="h-4 w-4" />
                <span>{fileName}</span>
              </div>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="submissionNotes">Private Note</Label>
            <Textarea
              id="submissionNotes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Optional note for your teacher"
              className="min-h-[100px]"
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="difficultyRating">Difficulty Rating</Label>
              <Input
                id="difficultyRating"
                type="number"
                min="1"
                max="5"
                value={difficultyRating}
                onChange={(event) => setDifficultyRating(event.target.value)}
                placeholder="1 = easy, 5 = very hard"
              />
              <p className="text-xs text-slate-500">Tell the system how difficult this assignment felt.</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="timeTakenMinutes">Time Taken (minutes)</Label>
              <Input
                id="timeTakenMinutes"
                type="number"
                min="1"
                value={timeTakenMinutes}
                onChange={(event) => setTimeTakenMinutes(event.target.value)}
                placeholder="How long did this take?"
              />
              <p className="text-xs text-slate-500">This helps estimate workload more accurately over time.</p>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => submitMutation.mutate()}
            disabled={submitMutation.isPending}
            className="bg-gradient-to-r from-blue-600 to-indigo-600"
          >
            <Send className="mr-2 h-4 w-4" />
            {submitMutation.isPending ? "Submitting..." : existingSubmission ? "Resubmit" : "Submit"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
