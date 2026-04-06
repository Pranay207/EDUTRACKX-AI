import React, { useState } from "react";
import { entities, auth, appLogs } from "@/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { X } from "lucide-react";

const SUBJECT_COLORS = [
  "#3B82F6", "#10B981", "#8B5CF6", "#F59E0B", 
  "#EF4444", "#06B6D4", "#EC4899", "#6366F1"
];

export default function SubjectForm({ subject, onClose }) {
  const [formData, setFormData] = useState(subject || {
    name: "",
    code: "",
    credits: 3,
    teacher: "",
    class_name: "",
    section_name: "",
    semester: "",
    target_grade: "",
    color: SUBJECT_COLORS[0]
  });

  const queryClient = useQueryClient();

  const saveMutation = useMutation({
    mutationFn: (data) => {
      if (subject?.id) {
        return entities.Subject.update(subject.id, data);
      }
      return entities.Subject.create(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subjects'] });
      onClose();
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    saveMutation.mutate(formData);
  };

  return (
    <Card className="bg-white/95 backdrop-blur-sm border-slate-200 shadow-xl">
      <CardHeader className="border-b">
        <div className="flex items-center justify-between">
          <CardTitle>{subject ? "Edit Subject" : "Add New Subject"}</CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4 pt-6">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name">Subject Name *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({...formData, name: e.target.value})}
                placeholder="e.g., Data Structures"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="code">Subject Code</Label>
              <Input
                id="code"
                value={formData.code}
                onChange={(e) => setFormData({...formData, code: e.target.value})}
                placeholder="e.g., CS201"
              />
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="credits">Credits *</Label>
              <Input
                id="credits"
                type="number"
                min="1"
                max="6"
                value={formData.credits}
                onChange={(e) => setFormData({...formData, credits: parseFloat(e.target.value)})}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="semester">Semester/Term</Label>
              <Input
                id="semester"
                value={formData.semester}
                onChange={(e) => setFormData({...formData, semester: e.target.value})}
                placeholder="e.g., Fall 2024"
              />
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="teacher">Teacher Name</Label>
              <Input
                id="teacher"
                value={formData.teacher}
                onChange={(e) => setFormData({...formData, teacher: e.target.value})}
                placeholder="e.g., Dr. Smith"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="class_name">Class</Label>
              <Input
                id="class_name"
                value={formData.class_name || ""}
                onChange={(e) => setFormData({...formData, class_name: e.target.value})}
                placeholder="e.g., Grade 10"
              />
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="section_name">Section</Label>
              <Input
                id="section_name"
                value={formData.section_name || ""}
                onChange={(e) => setFormData({...formData, section_name: e.target.value})}
                placeholder="e.g., A"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="target_grade">Target Grade</Label>
              <Input
                id="target_grade"
                value={formData.target_grade}
                onChange={(e) => setFormData({...formData, target_grade: e.target.value})}
                placeholder="e.g., A or 90%"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Color</Label>
            <div className="flex gap-3">
              {SUBJECT_COLORS.map(color => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setFormData({...formData, color})}
                  className={`w-10 h-10 rounded-full transition-all duration-200 ${
                    formData.color === color ? 'ring-4 ring-offset-2' : ''
                  }`}
                  style={{ 
                    backgroundColor: color,
                    ringColor: color
                  }}
                />
              ))}
            </div>
          </div>
        </CardContent>
        <CardFooter className="border-t flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button 
            type="submit"
            disabled={saveMutation.isPending}
            className="bg-gradient-to-r from-blue-600 to-indigo-600"
          >
            {saveMutation.isPending ? "Saving..." : subject ? "Update" : "Add Subject"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
