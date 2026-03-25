import React, { useState } from "react";
import { entities, auth, appLogs } from "@/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { X } from "lucide-react";
import { format } from "date-fns";

export default function StudySessionForm({ subjects, onClose }) {
  const [formData, setFormData] = useState({
    subject_id: "",
    duration_minutes: 30,
    date: format(new Date(), 'yyyy-MM-dd'),
    type: "regular",
    focus_score: 7,
    topics_covered: "",
    notes: ""
  });

  const queryClient = useQueryClient();

  const saveMutation = useMutation({
    mutationFn: (data) => entities.StudySession.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study-sessions'] });
      onClose();
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    saveMutation.mutate({
      ...formData,
      duration_minutes: parseInt(formData.duration_minutes),
      focus_score: parseInt(formData.focus_score)
    });
  };

  return (
    <Card className="bg-white/95 backdrop-blur-sm border-slate-200 shadow-xl">
      <CardHeader className="border-b">
        <div className="flex items-center justify-between">
          <CardTitle>Log Study Session</CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4 pt-6">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="subject_id">Subject *</Label>
              <Select
                value={formData.subject_id}
                onValueChange={(value) => setFormData({...formData, subject_id: value})}
                required
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select subject" />
                </SelectTrigger>
                <SelectContent>
                  {subjects.map(subject => (
                    <SelectItem key={subject.id} value={subject.id}>
                      {subject.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="type">Session Type</Label>
              <Select
                value={formData.type}
                onValueChange={(value) => setFormData({...formData, type: value})}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="regular">Regular Study</SelectItem>
                  <SelectItem value="pomodoro">Pomodoro</SelectItem>
                  <SelectItem value="revision">Revision</SelectItem>
                  <SelectItem value="practice">Practice</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="duration_minutes">Duration (minutes) *</Label>
              <Input
                id="duration_minutes"
                type="number"
                min="5"
                value={formData.duration_minutes}
                onChange={(e) => setFormData({...formData, duration_minutes: e.target.value})}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="date">Date *</Label>
              <Input
                id="date"
                type="date"
                value={formData.date}
                onChange={(e) => setFormData({...formData, date: e.target.value})}
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="focus_score">Focus Score (1-10)</Label>
            <Input
              id="focus_score"
              type="number"
              min="1"
              max="10"
              value={formData.focus_score}
              onChange={(e) => setFormData({...formData, focus_score: e.target.value})}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="topics_covered">Topics Covered</Label>
            <Input
              id="topics_covered"
              value={formData.topics_covered}
              onChange={(e) => setFormData({...formData, topics_covered: e.target.value})}
              placeholder="e.g., Chapters 3-5, Practice Problems"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => setFormData({...formData, notes: e.target.value})}
              placeholder="Any additional notes..."
              rows={3}
            />
          </div>
        </CardContent>
        <CardFooter className="border-t flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button 
            type="submit"
            disabled={saveMutation.isPending}
            className="bg-gradient-to-r from-purple-600 to-blue-600"
          >
            {saveMutation.isPending ? "Saving..." : "Log Session"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
