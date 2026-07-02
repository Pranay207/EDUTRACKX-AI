import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, PencilLine, Plus, Trash2, Video } from "lucide-react";
import { Link } from "react-router-dom";
import { entities } from "@/api";
import { useAuth } from "@/lib/AuthContext";
import { filterTeacherSubjects, normalizeId, normalizeRole, useAcademicEntities } from "@/lib/portalData";
import { notifyEnrolledStudentsAboutClass } from "@/lib/liveClassActions";
import { buildVirtualClassroomUrl } from "@/lib/liveClasses";
import { filterLiveClassesForRole, formatLiveClassDateTime, getLiveClassRuntimeStatus, sortLiveClassesByStart } from "@/lib/liveClasses";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const defaultFormState = {
  subject_id: "",
  topic: "",
  scheduled_date: "",
  scheduled_time: "10:00",
  duration_minutes: 60,
  meeting_link: "",
  notes: "",
};

function getStatusBadgeClass(status) {
  if (status === "live") return "bg-red-100 text-red-700";
  if (status === "completed") return "bg-slate-100 text-slate-700";
  if (status === "ended") return "bg-amber-100 text-amber-700";
  return "bg-blue-100 text-blue-700";
}

export default function ScheduleClass() {
  const { user } = useAuth();
  const role = normalizeRole(user?.role);
  const queryClient = useQueryClient();
  const { subjects, enrollments } = useAcademicEntities();
  const manageableSubjects = role === "admin" ? subjects : filterTeacherSubjects(subjects, user);
  const [editingId, setEditingId] = useState("");
  const [form, setForm] = useState(defaultFormState);
  const [statusMessage, setStatusMessage] = useState("");

  const { data: liveClasses = [] } = useQuery({
    queryKey: ["live-classes"],
    queryFn: () => entities.LiveClass.list("-created_date"),
    initialData: [],
  });

  const scopedLiveClasses = useMemo(
    () =>
      sortLiveClassesByStart(
        filterLiveClassesForRole({
          liveClasses,
          role,
          user,
          subjects,
          enrollments,
        })
      ),
    [liveClasses, role, user, subjects, enrollments]
  );

  const selectedSubject = manageableSubjects.find((subject) => normalizeId(subject.id) === normalizeId(form.subject_id)) || null;

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!selectedSubject) {
        throw new Error("Select a subject first.");
      }
      if (!form.topic.trim()) {
        throw new Error("Add a class topic.");
      }
      if (!form.scheduled_date || !form.scheduled_time) {
        throw new Error("Choose class date and time.");
      }
      if (!String(form.meeting_link || "").trim()) {
        throw new Error("Paste a meeting link for Google Meet or Zoom.");
      }

      const payload = {
        subject_id: selectedSubject.id,
        subject_name: selectedSubject.name,
        topic: form.topic.trim(),
        teacher_email: selectedSubject.teacher_email || user?.email || "",
        teacher_name: selectedSubject.teacher || user?.full_name || "",
        class_name: selectedSubject.class_name || "",
        section_name: selectedSubject.section_name || "",
        scheduled_date: form.scheduled_date,
        scheduled_time: form.scheduled_time,
        duration_minutes: Number(form.duration_minutes) || 60,
        meeting_link: form.meeting_link.trim(),
        notes: form.notes.trim(),
        status: "scheduled",
      };

      if (editingId) {
        return entities.LiveClass.update(editingId, payload);
      }

      const liveClass = await entities.LiveClass.create(payload);
      await notifyEnrolledStudentsAboutClass({
        liveClass,
        enrollments,
        createdBy: user?.email || "",
      });
      return liveClass;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["live-classes"] });
      queryClient.invalidateQueries({ queryKey: ["system-notifications"] });
      setEditingId("");
      setForm(defaultFormState);
      setStatusMessage("Online class saved, students were notified, and the classroom is ready.");
    },
    onError: (error) => setStatusMessage(error?.message || "Class could not be saved."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => entities.LiveClass.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["live-classes"] });
      setStatusMessage("Scheduled class removed.");
      if (editingId) {
        setEditingId("");
        setForm(defaultFormState);
      }
    },
  });

  if (role !== "teacher" && role !== "admin") {
    return (
      <Card className="border-dashed border-slate-300 bg-white/80 p-12 text-center">
        <CardTitle className="mb-3 text-2xl">Schedule Class</CardTitle>
        <p className="text-slate-600">Only teachers and admins can create online classes.</p>
      </Card>
    );
  }

  if (manageableSubjects.length === 0) {
    return (
      <Card className="border-dashed border-slate-300 bg-white/80 p-12 text-center">
        <CardTitle className="mb-3 text-2xl">Schedule Class</CardTitle>
        <p className="text-slate-600">No subjects are linked to this teacher/admin yet, so there is nothing to schedule.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="bg-gradient-to-r from-indigo-600 to-blue-600 bg-clip-text text-3xl font-bold text-transparent">
          Schedule Class
        </h1>
        <p className="mt-1 text-slate-600">
          Create online sessions, notify enrolled students instantly, and open the classroom hub from the same schedule.
        </p>
      </div>

      <Card className="bg-white/85 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>{editingId ? "Edit Online Class" : "Create Online Class"}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="subject_id">Subject</Label>
              <select
                id="subject_id"
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                value={form.subject_id}
                onChange={(event) => setForm((current) => ({ ...current, subject_id: event.target.value }))}
              >
                <option value="">Select subject</option>
                {manageableSubjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="topic">Topic</Label>
              <Input
                id="topic"
                value={form.topic}
                onChange={(event) => setForm((current) => ({ ...current, topic: event.target.value }))}
                placeholder="Quadratic Equations"
              />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="scheduled_date">Date</Label>
              <Input
                id="scheduled_date"
                type="date"
                value={form.scheduled_date}
                onChange={(event) => setForm((current) => ({ ...current, scheduled_date: event.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="scheduled_time">Time</Label>
              <Input
                id="scheduled_time"
                type="time"
                value={form.scheduled_time}
                onChange={(event) => setForm((current) => ({ ...current, scheduled_time: event.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="duration_minutes">Duration (minutes)</Label>
              <Input
                id="duration_minutes"
                type="number"
                min="15"
                step="5"
                value={form.duration_minutes}
                onChange={(event) => setForm((current) => ({ ...current, duration_minutes: event.target.value }))}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="meeting_link">Meeting Link</Label>
            <Input
              id="meeting_link"
              value={form.meeting_link}
              onChange={(event) => setForm((current) => ({ ...current, meeting_link: event.target.value }))}
              placeholder="https://meet.google.com/... or https://zoom.us/..."
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              rows={4}
              value={form.notes}
              onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
              placeholder="Bring your calculator"
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              <Plus className="mr-2 h-4 w-4" />
              {editingId ? "Update Class" : "Create Class"}
            </Button>
            {editingId ? (
              <Button
                variant="outline"
                onClick={() => {
                  setEditingId("");
                  setForm(defaultFormState);
                  setStatusMessage("");
                }}
              >
                Cancel Edit
              </Button>
            ) : null}
          </div>

          {statusMessage ? <p className="text-sm text-slate-500">{statusMessage}</p> : null}
        </CardContent>
      </Card>

      <Card className="bg-white/85 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>Scheduled Online Classes</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {scopedLiveClasses.length > 0 ? (
            scopedLiveClasses.map((liveClass) => {
              const runtimeStatus = getLiveClassRuntimeStatus(liveClass, new Date());
              return (
                <div key={liveClass.id} className="rounded-2xl border border-slate-200 p-4">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <p className="font-semibold text-slate-900">{liveClass.topic || liveClass.subject_name || "Online class"}</p>
                      <p className="mt-1 text-sm text-slate-500">{liveClass.subject_name || "Subject"}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Badge className={getStatusBadgeClass(runtimeStatus)}>{runtimeStatus}</Badge>
                        <Badge className="bg-slate-100 text-slate-700">
                          <CalendarDays className="mr-1 h-3 w-3" />
                          {formatLiveClassDateTime(liveClass)}
                        </Badge>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="icon"
                        variant="outline"
                        onClick={() => {
                          setEditingId(liveClass.id);
                          setForm({
                            subject_id: liveClass.subject_id || "",
                            topic: liveClass.topic || "",
                            scheduled_date: liveClass.scheduled_date || "",
                            scheduled_time: liveClass.scheduled_time || "10:00",
                            duration_minutes: liveClass.duration_minutes || 60,
                            meeting_link: liveClass.meeting_link || "",
                            notes: liveClass.notes || "",
                          });
                          setStatusMessage("");
                        }}
                      >
                        <PencilLine className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="outline"
                        className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                        onClick={() => deleteMutation.mutate(liveClass.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button asChild variant="outline">
                      <Link to={buildVirtualClassroomUrl(liveClass)}>
                        <Video className="mr-2 h-4 w-4" />
                        Open Classroom
                      </Link>
                    </Button>

                    {liveClass.meeting_link ? (
                      <Button asChild variant="outline">
                        <a href={liveClass.meeting_link} target="_blank" rel="noreferrer">
                          <Video className="mr-2 h-4 w-4" />
                          Open Meeting
                        </a>
                      </Button>
                    ) : null}
                  </div>
                </div>
              );
            })
          ) : (
            <p className="text-sm text-slate-500">No online classes have been scheduled yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

