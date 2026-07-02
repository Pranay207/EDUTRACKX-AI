import React, { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock3,
  MapPin,
  PencilLine,
  Plus,
  School,
  Trash2,
  Video,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import StatsCard from "@/components/dashboard/StatsCard";
import { useAuth } from "@/lib/AuthContext";
import {
  buildParentChildSnapshot,
  filterTeacherSubjects,
  normalizeId,
  normalizeRole,
  useAcademicEntities,
} from "@/lib/portalData";
import {
  TIMETABLE_DAYS,
  createTimetableSlot,
  deleteTimetableSlot,
  detectTimetableClashes,
  filterTimetableSlotsForRole,
  formatTimetableRange,
  groupTimetableByDay,
  listTimetableClashes,
  listTimetableSlots,
  updateTimetableSlot,
} from "@/lib/timetable";

const defaultFormState = {
  subject_id: "",
  day_of_week: TIMETABLE_DAYS[0],
  start_time: "09:00",
  end_time: "09:45",
  class_name: "",
  section_name: "",
  room: "",
  attendance_mode: "offline",
  meeting_link: "",
  notes: "",
};

function getRoleCopy(role) {
  if (role === "teacher") {
    return {
      title: "Teaching Timetable",
      subtitle: "Build and manage your weekly class schedule with clash warnings before anything goes live.",
    };
  }

  if (role === "parent") {
    return {
      title: "Child Timetable",
      subtitle: "A personal view of your linked child's weekly classes, rooms, and online sessions.",
    };
  }

  if (role === "admin") {
    return {
      title: "School Timetable",
      subtitle: "Manage the weekly schedule across classes, sections, teachers, rooms, and online sessions.",
    };
  }

  return {
    title: "My Timetable",
    subtitle: "See your personal weekly class schedule with rooms, timings, and session links in one place.",
  };
}

function TimetableSlotCard({ slot, showClassDetails = false, onEdit, onDelete, canManage = false }) {
  const classLabel = [slot.class_name, slot.section_name].filter(Boolean).join(" / ");
  const modeLabel = slot.attendance_mode === "hybrid" ? "Hybrid" : slot.attendance_mode === "online" ? "Online" : "Offline";

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-slate-900">{slot.subject_name}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge variant="secondary" className="border-0 bg-blue-100 text-blue-700">
              <Clock3 className="mr-1 h-3 w-3" />
              {formatTimetableRange(slot)}
            </Badge>
            <Badge variant="secondary" className="border-0 bg-emerald-100 text-emerald-700">
              <School className="mr-1 h-3 w-3" />
              {modeLabel}
            </Badge>
          </div>
        </div>
        {canManage ? (
          <div className="flex gap-2">
            <Button size="icon" variant="outline" onClick={() => onEdit?.(slot)}>
              <PencilLine className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="outline"
              className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
              onClick={() => onDelete?.(slot)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ) : null}
      </div>

      <div className="mt-4 space-y-2 text-sm text-slate-600">
        {showClassDetails && classLabel ? (
          <div className="flex items-center gap-2">
            <School className="h-4 w-4 text-slate-400" />
            <span>{classLabel}</span>
          </div>
        ) : null}
        {slot.room ? (
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-slate-400" />
            <span>{slot.room}</span>
          </div>
        ) : null}
        {slot.teacher_name ? (
          <p className="text-slate-500">Teacher: {slot.teacher_name}</p>
        ) : null}
        {slot.notes ? <p className="text-slate-500">{slot.notes}</p> : null}
      </div>

      {slot.meeting_link ? (
        <Button asChild variant="outline" className="mt-4 w-full justify-center">
          <a href={slot.meeting_link} target="_blank" rel="noreferrer">
            <Video className="mr-2 h-4 w-4" />
            Join Session
          </a>
        </Button>
      ) : null}
    </div>
  );
}

export default function Timetable() {
  const { user } = useAuth();
  const role = normalizeRole(user?.role);
  const copy = getRoleCopy(role);
  const queryClient = useQueryClient();
  const academic = useAcademicEntities();
  const { subjects, enrollments } = academic;
  const childSnapshot = role === "parent" ? buildParentChildSnapshot({ user, ...academic }) : null;
  const teacherSubjects = useMemo(() => filterTeacherSubjects(subjects, user), [subjects, user]);
  const manageableSubjects = role === "admin" ? subjects : role === "teacher" ? teacherSubjects : [];
  const [editingSlotId, setEditingSlotId] = useState("");
  const [form, setForm] = useState(defaultFormState);
  const [statusMessage, setStatusMessage] = useState("");

  const { data: allSlots = [] } = useQuery({
    queryKey: ["timetable-slots"],
    queryFn: listTimetableSlots,
    initialData: [],
  });

  useEffect(() => {
    const sync = () => queryClient.invalidateQueries({ queryKey: ["timetable-slots"] });
    window.addEventListener("focus", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("focus", sync);
      window.removeEventListener("storage", sync);
    };
  }, [queryClient]);

  useEffect(() => {
    if (manageableSubjects.length === 0) return;
    if (editingSlotId) return;
    if (form.subject_id && manageableSubjects.some((subject) => normalizeId(subject.id) === normalizeId(form.subject_id))) {
      return;
    }

    const firstSubject = manageableSubjects[0];
    setForm((current) => ({
      ...current,
      subject_id: normalizeId(firstSubject.id),
      class_name: current.class_name || firstSubject.class_name || "",
      section_name: current.section_name || firstSubject.section_name || "",
    }));
  }, [manageableSubjects, editingSlotId, form.subject_id]);

  const scopedSlots = useMemo(
    () =>
      filterTimetableSlotsForRole({
        slots: allSlots,
        role,
        user,
        subjects,
        enrollments,
      }),
    [allSlots, role, user, subjects, enrollments]
  );

  const manageableSlotIds = new Set(
    (role === "admin" ? allSlots : scopedSlots).map((slot) => normalizeId(slot.id))
  );
  const managedSlots = allSlots.filter((slot) => manageableSlotIds.has(normalizeId(slot.id)));
  const groupedSlots = useMemo(() => groupTimetableByDay(scopedSlots), [scopedSlots]);
  const visibleClashes = useMemo(
    () => listTimetableClashes(role === "admin" ? allSlots : managedSlots),
    [role, allSlots, managedSlots]
  );

  const selectedSubject = manageableSubjects.find((subject) => normalizeId(subject.id) === normalizeId(form.subject_id)) || null;
  const draftPayload = selectedSubject
    ? {
        ...form,
        subject_id: selectedSubject.id,
        subject_name: selectedSubject.name,
        teacher_email: selectedSubject.teacher_email || user?.email || "",
        teacher_name: selectedSubject.teacher || user?.full_name || "",
        class_name: form.class_name || selectedSubject.class_name || "",
        section_name: form.section_name || selectedSubject.section_name || "",
      }
    : null;
  const draftClashes = draftPayload ? detectTimetableClashes(draftPayload, allSlots, { ignoreId: editingSlotId }) : [];

  const createMutation = useMutation({
    mutationFn: createTimetableSlot,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timetable-slots"] });
      setStatusMessage("Timetable slot saved.");
      setForm((current) => ({
        ...defaultFormState,
        subject_id: current.subject_id,
        class_name: selectedSubject?.class_name || "",
        section_name: selectedSubject?.section_name || "",
      }));
    },
    onError: (error) => setStatusMessage(error?.message || "Timetable slot could not be saved."),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => updateTimetableSlot(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timetable-slots"] });
      setStatusMessage("Timetable slot updated.");
      setEditingSlotId("");
      setForm((current) => ({
        ...defaultFormState,
        subject_id: current.subject_id,
      }));
    },
    onError: (error) => setStatusMessage(error?.message || "Timetable slot could not be updated."),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteTimetableSlot,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timetable-slots"] });
      setStatusMessage("Timetable slot removed.");
    },
    onError: (error) => setStatusMessage(error?.message || "Timetable slot could not be deleted."),
  });

  const totalDays = new Set(scopedSlots.map((slot) => slot.day_of_week)).size;
  const onlineSlots = scopedSlots.filter((slot) => slot.attendance_mode === "online" || slot.attendance_mode === "hybrid").length;
  const todayLabel = new Date().toLocaleDateString("en-US", { weekday: "long" });
  const todaySlots = groupedSlots.find((entry) => entry.day === todayLabel)?.slots || [];
  const canManage = role === "teacher" || role === "admin";
  const canSeeClassDetails = role === "teacher" || role === "admin";

  function handleFormChange(key, value) {
    setStatusMessage("");
    setForm((current) => ({ ...current, [key]: value }));
  }

  function handleSubjectChange(nextSubjectId) {
    const subject = manageableSubjects.find((item) => normalizeId(item.id) === normalizeId(nextSubjectId));
    setStatusMessage("");
    setForm((current) => ({
      ...current,
      subject_id: nextSubjectId,
      class_name: subject?.class_name || current.class_name,
      section_name: subject?.section_name || current.section_name,
    }));
  }

  function resetForm() {
    setEditingSlotId("");
    setStatusMessage("");
    setForm({
      ...defaultFormState,
      subject_id: manageableSubjects[0]?.id || "",
      class_name: manageableSubjects[0]?.class_name || "",
      section_name: manageableSubjects[0]?.section_name || "",
    });
  }

  function handleEdit(slot) {
    setEditingSlotId(slot.id);
    setStatusMessage("");
    setForm({
      subject_id: normalizeId(slot.subject_id),
      day_of_week: slot.day_of_week || TIMETABLE_DAYS[0],
      start_time: slot.start_time || "09:00",
      end_time: slot.end_time || "09:45",
      class_name: slot.class_name || "",
      section_name: slot.section_name || "",
      room: slot.room || "",
      attendance_mode: slot.attendance_mode || "offline",
      meeting_link: slot.meeting_link || "",
      notes: slot.notes || "",
    });
  }

  function handleDelete(slot) {
    if (!window.confirm(`Remove ${slot.subject_name} from the timetable?`)) {
      return;
    }
    deleteMutation.mutate(slot.id);
  }

  function handleSubmit(event) {
    event.preventDefault();
    setStatusMessage("");

    if (!selectedSubject) {
      setStatusMessage("Select a subject before saving.");
      return;
    }

    const payload = {
      ...form,
      subject_id: selectedSubject.id,
      subject_name: selectedSubject.name,
      teacher_email: selectedSubject.teacher_email || user?.email || "",
      teacher_name: selectedSubject.teacher || user?.full_name || "",
      class_name: form.class_name || selectedSubject.class_name || "",
      section_name: form.section_name || selectedSubject.section_name || "",
    };

    if (editingSlotId) {
      updateMutation.mutate({ id: editingSlotId, payload });
      return;
    }

    createMutation.mutate(payload);
  }

  if (role === "parent" && childSnapshot && !childSnapshot.linked) {
    return (
      <Card className="border-dashed border-slate-300 bg-white/80 p-12 text-center">
        <CardTitle className="mb-3 text-2xl">Child Timetable</CardTitle>
        <p className="text-slate-600">
          No child is linked to this parent account yet. Add `child_email` to the parent profile to unlock the timetable view.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-3xl font-bold text-transparent">
          {copy.title}
        </h1>
        <p className="mt-1 text-slate-600">{copy.subtitle}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatsCard
          title="Visible Slots"
          value={scopedSlots.length}
          subtitle="Classes in your weekly view"
          icon={CalendarDays}
          color="from-blue-500 to-indigo-600"
        />
        <StatsCard
          title="Active Days"
          value={totalDays}
          subtitle="Days with scheduled classes"
          icon={Clock3}
          color="from-emerald-500 to-teal-600"
        />
        <StatsCard
          title="Online / Hybrid"
          value={onlineSlots}
          subtitle="Sessions with remote access"
          icon={Video}
          color="from-purple-500 to-indigo-600"
        />
        <StatsCard
          title="Clash Alerts"
          value={visibleClashes.length}
          subtitle={canManage ? "Teacher, class, or room overlaps" : "Shared schedule conflicts"}
          icon={AlertTriangle}
          color="from-amber-500 to-orange-600"
        />
      </div>

      {role === "parent" && childSnapshot?.linked ? (
        <Card className="border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50">
          <CardContent className="grid gap-4 p-5 md:grid-cols-3">
            <div>
              <p className="text-sm text-slate-500">Child</p>
              <p className="font-semibold text-slate-900">{childSnapshot.childName}</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Linked Email</p>
              <p className="font-semibold text-slate-900">{childSnapshot.childEmail}</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Enrolled Subjects</p>
              <p className="font-semibold text-slate-900">{childSnapshot.childSubjects.length}</p>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {canManage ? (
        <div className="grid gap-6 xl:grid-cols-[1fr_0.95fr]">
          <Card className="bg-white/80 backdrop-blur-sm">
            <CardHeader>
              <CardTitle>{editingSlotId ? "Edit Timetable Slot" : "Add Timetable Slot"}</CardTitle>
            </CardHeader>
            <CardContent>
              {manageableSubjects.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No subjects are assigned yet, so there is nothing to schedule. Link subjects to this teacher or add subjects as admin first.
                </p>
              ) : (
                <form className="space-y-4" onSubmit={handleSubmit}>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="timetable_subject">Subject</Label>
                      <select
                        id="timetable_subject"
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                        value={form.subject_id}
                        onChange={(event) => handleSubjectChange(event.target.value)}
                      >
                        <option value="">Select subject</option>
                        {manageableSubjects.map((subject) => (
                          <option key={subject.id} value={normalizeId(subject.id)}>
                            {subject.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="timetable_day">Day</Label>
                      <select
                        id="timetable_day"
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                        value={form.day_of_week}
                        onChange={(event) => handleFormChange("day_of_week", event.target.value)}
                      >
                        {TIMETABLE_DAYS.map((day) => (
                          <option key={day} value={day}>
                            {day}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="timetable_start">Start Time</Label>
                      <Input
                        id="timetable_start"
                        type="time"
                        value={form.start_time}
                        onChange={(event) => handleFormChange("start_time", event.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="timetable_end">End Time</Label>
                      <Input
                        id="timetable_end"
                        type="time"
                        value={form.end_time}
                        onChange={(event) => handleFormChange("end_time", event.target.value)}
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="timetable_class">Class</Label>
                      <Input
                        id="timetable_class"
                        value={form.class_name}
                        onChange={(event) => handleFormChange("class_name", event.target.value)}
                        placeholder="Grade 10"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="timetable_section">Section</Label>
                      <Input
                        id="timetable_section"
                        value={form.section_name}
                        onChange={(event) => handleFormChange("section_name", event.target.value)}
                        placeholder="A"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="timetable_room">Room</Label>
                      <Input
                        id="timetable_room"
                        value={form.room}
                        onChange={(event) => handleFormChange("room", event.target.value)}
                        placeholder="Lab 2 / Room 104"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="timetable_mode">Attendance Mode</Label>
                      <select
                        id="timetable_mode"
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                        value={form.attendance_mode}
                        onChange={(event) => handleFormChange("attendance_mode", event.target.value)}
                      >
                        <option value="offline">Offline</option>
                        <option value="online">Online</option>
                        <option value="hybrid">Hybrid</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="timetable_meeting">Meeting Link</Label>
                    <Input
                      id="timetable_meeting"
                      value={form.meeting_link}
                      onChange={(event) => handleFormChange("meeting_link", event.target.value)}
                      placeholder="https://meet.google.com/..."
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="timetable_notes">Notes</Label>
                    <Textarea
                      id="timetable_notes"
                      value={form.notes}
                      onChange={(event) => handleFormChange("notes", event.target.value)}
                      rows={4}
                      placeholder="Optional notes like lab materials, uniform, or session instructions."
                    />
                  </div>

                  {draftClashes.length > 0 ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                      <p className="font-semibold">Clash detected before save</p>
                      <p className="mt-1">{draftClashes[0].message}</p>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                      <p className="font-semibold">Schedule window looks clear</p>
                      <p className="mt-1">No class, teacher, or room overlap is currently blocking this slot.</p>
                    </div>
                  )}

                  {statusMessage ? <p className="text-sm text-slate-500">{statusMessage}</p> : null}

                  <div className="flex flex-wrap gap-3">
                    <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                      {editingSlotId ? (
                        <>
                          <CheckCircle2 className="mr-2 h-4 w-4" />
                          Update Slot
                        </>
                      ) : (
                        <>
                          <Plus className="mr-2 h-4 w-4" />
                          Add Slot
                        </>
                      )}
                    </Button>
                    {editingSlotId ? (
                      <Button type="button" variant="outline" onClick={resetForm}>
                        Cancel Edit
                      </Button>
                    ) : null}
                  </div>
                </form>
              )}
            </CardContent>
          </Card>

          <Card className="bg-white/80 backdrop-blur-sm">
            <CardHeader>
              <CardTitle>Managed Slots</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {managedSlots.length > 0 ? (
                managedSlots.map((slot) => (
                  <TimetableSlotCard
                    key={slot.id}
                    slot={slot}
                    canManage
                    showClassDetails
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                  />
                ))
              ) : (
                <p className="text-sm text-slate-500">No timetable slots have been created yet.</p>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Today&apos;s View</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {todaySlots.length > 0 ? (
              todaySlots.map((slot) => (
                <TimetableSlotCard
                  key={slot.id}
                  slot={slot}
                  showClassDetails={canSeeClassDetails}
                />
              ))
            ) : (
              <p className="text-sm text-slate-500">No classes are scheduled for {todayLabel} in this timetable view.</p>
            )}
          </CardContent>
        </Card>

        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Clash Watch</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {visibleClashes.length > 0 ? (
              visibleClashes.slice(0, 8).map((clash) => (
                <div key={clash.key} className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <p className="font-semibold text-amber-900">{clash.message}</p>
                  <p className="mt-2 text-sm text-amber-800">
                    {clash.left.subject_name} and {clash.right.subject_name} overlap on {clash.left.day_of_week}.
                  </p>
                </div>
              ))
            ) : (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                No clashes are blocking the current timetable.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="bg-white/80 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>Weekly Schedule</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {groupedSlots.map((day) => (
            <div key={day.day} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="mb-4 flex items-center justify-between gap-3">
                <p className="font-semibold text-slate-900">{day.day}</p>
                <Badge variant="secondary" className="border-0 bg-slate-200 text-slate-700">
                  {day.slots.length}
                </Badge>
              </div>
              <div className="space-y-3">
                {day.slots.length > 0 ? (
                  day.slots.map((slot) => (
                    <TimetableSlotCard
                      key={slot.id}
                      slot={slot}
                      showClassDetails={canSeeClassDetails}
                      canManage={false}
                    />
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No slot scheduled.</p>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

