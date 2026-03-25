import React, { useMemo, useState } from "react";
import { entities } from "@/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { X, Trash2, Plus } from "lucide-react";
import { format } from "date-fns";

export default function MarkForm({
  subject,
  onClose,
  extraPayload = {},
  filterMark = () => true,
  canCreate = true,
  canDeleteMark = () => true,
  readOnlyMessage = "",
  formTitle = "Add New Mark",
}) {
  const [formData, setFormData] = useState({
    subject_id: subject.id,
    exam_type: "quiz",
    title: "",
    marks_obtained: "",
    max_marks: 100,
    weightage: 0,
    date: format(new Date(), "yyyy-MM-dd"),
    notes: "",
  });

  const queryClient = useQueryClient();

  const { data: marks = [] } = useQuery({
    queryKey: ["marks", subject.id],
    queryFn: () => entities.Mark.filter({ subject_id: subject.id }, "-date"),
    initialData: [],
  });

  const visibleMarks = useMemo(() => marks.filter((mark) => filterMark(mark)), [filterMark, marks]);

  const saveMutation = useMutation({
    mutationFn: (data) => entities.Mark.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["marks"] });
      setFormData((current) => ({
        ...current,
        title: "",
        marks_obtained: "",
        notes: "",
      }));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => entities.Mark.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["marks"] });
    },
  });

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!canCreate) return;

    saveMutation.mutate({
      ...formData,
      ...extraPayload,
      marks_obtained: parseFloat(formData.marks_obtained),
      max_marks: parseFloat(formData.max_marks),
      weightage: parseFloat(formData.weightage),
    });
  };

  const handleDelete = (id) => {
    if (window.confirm("Delete this mark?")) {
      deleteMutation.mutate(id);
    }
  };

  return (
    <Card className="border-slate-200 bg-white/95 shadow-xl backdrop-blur-sm">
      <CardHeader className="border-b" style={{ backgroundColor: `${subject.color}15` }}>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <div className="h-3 w-3 rounded-full" style={{ backgroundColor: subject.color }} />
              {subject.name} - Marks
            </CardTitle>
            <p className="mt-1 text-sm text-slate-600">{subject.code}</p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-6 pt-6">
        {canCreate ? (
          <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <h4 className="flex items-center gap-2 font-semibold text-slate-900">
              <Plus className="h-4 w-4" />
              {formTitle}
            </h4>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="exam_type">Exam Type</Label>
                <Select value={formData.exam_type} onValueChange={(value) => setFormData({ ...formData, exam_type: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="quiz">Quiz</SelectItem>
                    <SelectItem value="midterm">Midterm</SelectItem>
                    <SelectItem value="final">Final Exam</SelectItem>
                    <SelectItem value="assignment">Assignment</SelectItem>
                    <SelectItem value="project">Project</SelectItem>
                    <SelectItem value="lab">Lab</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(event) => setFormData({ ...formData, title: event.target.value })}
                  placeholder="e.g., Quiz 1"
                  required
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="marks_obtained">Marks Obtained</Label>
                <Input
                  id="marks_obtained"
                  type="number"
                  step="0.01"
                  value={formData.marks_obtained}
                  onChange={(event) => setFormData({ ...formData, marks_obtained: event.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="max_marks">Max Marks</Label>
                <Input
                  id="max_marks"
                  type="number"
                  value={formData.max_marks}
                  onChange={(event) => setFormData({ ...formData, max_marks: event.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="date">Date</Label>
                <Input
                  id="date"
                  type="date"
                  value={formData.date}
                  onChange={(event) => setFormData({ ...formData, date: event.target.value })}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Notes (Optional)</Label>
              <Textarea
                id="notes"
                value={formData.notes}
                onChange={(event) => setFormData({ ...formData, notes: event.target.value })}
                placeholder="Any additional notes..."
                rows={2}
              />
            </div>

            <Button type="submit" disabled={saveMutation.isPending} className="w-full bg-gradient-to-r from-blue-600 to-indigo-600">
              {saveMutation.isPending ? "Saving..." : "Save Mark"}
            </Button>
          </form>
        ) : readOnlyMessage ? (
          <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-700">{readOnlyMessage}</div>
        ) : null}

        <div className="space-y-3">
          <h4 className="font-semibold text-slate-900">Marks ({visibleMarks.length})</h4>

          {visibleMarks.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-600">No marks recorded yet</p>
          ) : (
            <div className="max-h-80 space-y-2 overflow-y-auto">
              {visibleMarks.map((mark) => {
                const percentage = mark.max_marks ? (mark.marks_obtained / mark.max_marks) * 100 : 0;
                const markOwner = mark.student_email ? "Teacher Added" : "Self Tracked";
                const canDelete = canDeleteMark(mark);

                return (
                  <div
                    key={mark.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-3 transition-all hover:shadow-md"
                  >
                    <div className="flex-1">
                      <div className="mb-1 flex items-center gap-2">
                        <p className="font-semibold text-slate-900">{mark.title}</p>
                        <span className="text-xs uppercase text-slate-500">{mark.exam_type}</span>
                        <Badge variant="outline">{markOwner}</Badge>
                      </div>
                      <div className="flex items-center gap-4 text-sm">
                        <span className="text-slate-600">
                          {mark.marks_obtained}/{mark.max_marks}
                        </span>
                        <span className="font-bold text-slate-900">{percentage.toFixed(1)}%</span>
                        <span className="text-slate-500">{format(new Date(mark.date), "MMM d, yyyy")}</span>
                      </div>
                    </div>
                    {canDelete ? (
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(mark.id)}>
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
