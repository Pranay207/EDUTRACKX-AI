import React, { useState } from "react";
import { entities, auth, appLogs } from "@/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { X, Check } from "lucide-react";
import { format } from "date-fns";

export default function AttendanceForm({ subjects, onClose }) {
  const [bulkMode, setBulkMode] = useState(false);
  const [formData, setFormData] = useState({
    subject_id: "",
    date: format(new Date(), 'yyyy-MM-dd'),
    status: "present",
    notes: ""
  });
  const [bulkData, setBulkData] = useState(
    subjects.map(s => ({ subject_id: s.id, status: "present" }))
  );

  const queryClient = useQueryClient();

  const saveMutation = useMutation({
    mutationFn: (data) => {
      if (bulkMode) {
        const records = bulkData
          .filter(item => item.status !== "")
          .map(item => ({
            subject_id: item.subject_id,
            date: formData.date,
            status: item.status
          }));
        return entities.AttendanceRecord.bulkCreate(records);
      }
      return entities.AttendanceRecord.create(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
      onClose();
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    saveMutation.mutate(formData);
  };

  const handleBulkSubmit = () => {
    saveMutation.mutate();
  };

  const updateBulkStatus = (subjectId, status) => {
    setBulkData(prev => prev.map(item =>
      item.subject_id === subjectId ? { ...item, status } : item
    ));
  };

  return (
    <Card className="bg-white/95 backdrop-blur-sm border-slate-200 shadow-xl">
      <CardHeader className="border-b">
        <div className="flex items-center justify-between">
          <CardTitle>Mark Attendance</CardTitle>
          <div className="flex items-center gap-2">
            <Button
              variant={bulkMode ? "default" : "outline"}
              size="sm"
              onClick={() => setBulkMode(!bulkMode)}
            >
              {bulkMode ? "Single Mode" : "Bulk Mode"}
            </Button>
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardHeader>

      {!bulkMode ? (
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4 pt-6">
            <div className="space-y-2">
              <Label htmlFor="subject">Subject *</Label>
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

            <div className="grid md:grid-cols-2 gap-4">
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

              <div className="space-y-2">
                <Label htmlFor="status">Status *</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) => setFormData({...formData, status: value})}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="present">Present</SelectItem>
                    <SelectItem value="absent">Absent</SelectItem>
                    <SelectItem value="late">Late</SelectItem>
                    <SelectItem value="excused">Excused</SelectItem>
                  </SelectContent>
                </Select>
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
              {saveMutation.isPending ? "Saving..." : "Save"}
            </Button>
          </CardFooter>
        </form>
      ) : (
        <>
          <CardContent className="space-y-4 pt-6">
            <div className="space-y-2 mb-4">
              <Label htmlFor="bulk_date">Date for All *</Label>
              <Input
                id="bulk_date"
                type="date"
                value={formData.date}
                onChange={(e) => setFormData({...formData, date: e.target.value})}
              />
            </div>

            <div className="space-y-3 max-h-96 overflow-y-auto">
              {subjects.map(subject => {
                const currentStatus = bulkData.find(b => b.subject_id === subject.id)?.status || "present";
                
                return (
                  <Card key={subject.id} className="p-4 bg-slate-50">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div 
                          className="w-3 h-3 rounded-full" 
                          style={{ backgroundColor: subject.color }}
                        />
                        <span className="font-medium">{subject.name}</span>
                      </div>
                      <div className="flex gap-2">
                        {['present', 'absent', 'late', 'excused'].map(status => (
                          <Button
                            key={status}
                            size="sm"
                            variant={currentStatus === status ? "default" : "outline"}
                            onClick={() => updateBulkStatus(subject.id, status)}
                            className="capitalize"
                          >
                            {status === "present" && currentStatus === status && <Check className="w-3 h-3 mr-1" />}
                            {status}
                          </Button>
                        ))}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          </CardContent>
          <CardFooter className="border-t flex justify-end gap-3">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button 
              onClick={handleBulkSubmit}
              disabled={saveMutation.isPending}
              className="bg-gradient-to-r from-blue-600 to-indigo-600"
            >
              {saveMutation.isPending ? "Saving..." : "Save All"}
            </Button>
          </CardFooter>
        </>
      )}
    </Card>
  );
}
