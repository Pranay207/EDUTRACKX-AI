import React, { useState } from "react";
import { entities, auth, appLogs } from "@/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { X, AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { format } from "date-fns";

export default function EnrollmentForm({ terms, subjects, enrollments, preSelectedTerm, onClose }) {
  const normalizeId = (value) => (value === null || value === undefined ? "" : String(value));

  const [formData, setFormData] = useState({
    term_id: normalizeId(preSelectedTerm),
    subject_id: "",
    enrollment_date: format(new Date(), 'yyyy-MM-dd'),
    status: "enrolled"
  });
  const [error, setError] = useState(null);

  const queryClient = useQueryClient();

  const saveMutation = useMutation({
    mutationFn: (data) => entities.Enrollment.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['enrollments'] });
      onClose();
    },
    onError: (error) => {
      setError(error?.message || "Unable to create this enrollment right now.");
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setError(null);

    // Check if already enrolled
    const alreadyEnrolled = enrollments.find(
      e => normalizeId(e.term_id) === formData.term_id && 
           normalizeId(e.subject_id) === formData.subject_id && 
           e.status === "enrolled"
    );

    if (alreadyEnrolled) {
      setError("You are already enrolled in this subject for the selected term");
      return;
    }

    const selectedSubject = subjects.find(
      (subject) => normalizeId(subject.id) === normalizeId(formData.subject_id)
    );

    saveMutation.mutate({
      ...formData,
      class_name: selectedSubject?.class_name || "",
      section_name: selectedSubject?.section_name || "",
    });
  };

  // Filter subjects that are available for enrollment in selected term
  const availableSubjects = subjects.filter(subject => {
    // Check if already enrolled in this subject for this term
    const existingEnrollment = enrollments.find(
      e => normalizeId(e.term_id) === formData.term_id && 
           normalizeId(e.subject_id) === normalizeId(subject.id) && 
           e.status === "enrolled"
    );
    return !existingEnrollment;
  });

  return (
    <Card className="bg-white/95 backdrop-blur-sm border-slate-200 shadow-xl">
      <CardHeader className="border-b">
        <div className="flex items-center justify-between">
          <CardTitle>Enroll in Course</CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4 pt-6">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="w-4 h-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label htmlFor="term_id">Select Term *</Label>
            <Select
              value={formData.term_id}
              onValueChange={(value) => setFormData({...formData, term_id: value})}
              required
            >
              <SelectTrigger>
                <SelectValue placeholder="Select term" />
              </SelectTrigger>
              <SelectContent>
                {terms.map(term => (
                  <SelectItem key={term.id} value={normalizeId(term.id)}>
                    {term.name} ({term.status})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="subject_id">Select Subject *</Label>
            <Select
              value={formData.subject_id}
              onValueChange={(value) => setFormData({...formData, subject_id: value})}
              required
              disabled={!formData.term_id}
            >
              <SelectTrigger>
                <SelectValue placeholder={formData.term_id ? "Select subject" : "Select a term first"} />
              </SelectTrigger>
              <SelectContent>
                {availableSubjects.length === 0 ? (
                  <div className="p-4 text-center text-sm text-slate-500">
                    No subjects available or all subjects already enrolled
                  </div>
                ) : (
                  availableSubjects.map(subject => (
                    <SelectItem key={subject.id} value={normalizeId(subject.id)}>
                      {subject.name} ({subject.code}) - {subject.credits} credits
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>

          {formData.term_id && formData.subject_id && (
            <Alert className="bg-blue-50 border-blue-300">
              <AlertDescription className="text-sm">
                <strong>Enrolling in:</strong> {subjects.find(s => normalizeId(s.id) === formData.subject_id)?.name}
                <br />
                <strong>Term:</strong> {terms.find(t => normalizeId(t.id) === formData.term_id)?.name}
                <br />
                <strong>Credits:</strong> {subjects.find(s => normalizeId(s.id) === formData.subject_id)?.credits}
                <br />
                <strong>Class / Section:</strong> {subjects.find(s => normalizeId(s.id) === formData.subject_id)?.class_name || "Not set"}
                {" / "}
                {subjects.find(s => normalizeId(s.id) === formData.subject_id)?.section_name || "General"}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
        <CardFooter className="border-t flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button 
            type="submit"
            disabled={saveMutation.isPending || !formData.term_id || !formData.subject_id}
            className="bg-gradient-to-r from-blue-600 to-indigo-600"
          >
            {saveMutation.isPending ? "Enrolling..." : "Enroll"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
