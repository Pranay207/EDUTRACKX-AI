import React, { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Copy,
  ExternalLink,
  PlayCircle,
  Radio,
  Users,
  Video,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { entities } from "@/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useAuth } from "@/lib/AuthContext";
import { createPageUrl } from "@/utils";
import { buildParentChildSnapshot, normalizeRole, useAcademicEntities } from "@/lib/portalData";
import { ensureLiveClassStarted, joinLiveClass } from "@/lib/liveClassActions";
import {
  filterLiveClassesForRole,
  findClassAttendanceEntry,
  formatLiveClassDateTime,
  getEnrolledStudentsForLiveClass,
  getLiveClassCountdownLabel,
  getLiveClassRuntimeStatus,
  getUpcomingLiveClass,
  hasRecording,
  isJoinWindowOpen,
  sortLiveClassesByStart,
  summarizeLiveClass,
} from "@/lib/liveClasses";

const ROLE_COPY = {
  student: {
    title: "Virtual Classroom",
    description: "Join your next online class, track attendance, and open recordings without extra clutter.",
    primaryLabel: "Join Class",
    secondaryLabel: "Live Classes",
    empty: "Your scheduled online classes will appear here once teachers create them.",
  },
  teacher: {
    title: "Virtual Classroom",
    description: "Open the active room, monitor attendance, and keep each session simple and organized.",
    primaryLabel: "Open Room",
    secondaryLabel: "Live Sessions",
    empty: "Create a live class first and it will appear here as your main classroom room.",
  },
  parent: {
    title: "Class Viewer",
    description: "Parents can follow upcoming classes and recordings without the live teaching controls.",
    primaryLabel: "View Class",
    secondaryLabel: "Parent Dashboard",
    empty: "Classes will appear here after your child is linked to active enrollments.",
  },
  admin: {
    title: "Virtual Classroom",
    description: "Oversee active online rooms, review attendance, and jump into scheduled classes when needed.",
    primaryLabel: "Open Room",
    secondaryLabel: "Live Sessions",
    empty: "Scheduled live classes will appear here once staff create them.",
  },
};

function getStatusBadgeClass(status) {
  if (status === "live") return "bg-red-100 text-red-700";
  if (status === "completed") return "bg-emerald-100 text-emerald-700";
  if (status === "ended") return "bg-amber-100 text-amber-700";
  return "bg-blue-100 text-blue-700";
}

function getRoleAccent(role) {
  if (role === "teacher") return "from-emerald-500 to-teal-500";
  if (role === "parent") return "from-fuchsia-500 to-pink-500";
  if (role === "admin") return "from-violet-500 to-indigo-500";
  return "from-blue-500 to-cyan-500";
}

function formatClassLabel(liveClass = {}) {
  return [liveClass.class_name, liveClass.section_name].filter(Boolean).join(" / ") || "All linked learners";
}

function getInitials(name) {
  return (
    String(name || "")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "ET"
  );
}

export default function VirtualClassroom() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const role = normalizeRole(user?.role);
  const copy = ROLE_COPY[role] || ROLE_COPY.student;
  const accent = getRoleAccent(role);
  const academic = useAcademicEntities();
  const { subjects, enrollments } = academic;
  const child = role === "parent" ? buildParentChildSnapshot({ user, ...academic }) : null;
  const [now, setNow] = useState(() => new Date());
  const [selectedClassId, setSelectedClassId] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const requestedClassId = String(searchParams.get("class_id") || searchParams.get("classId") || "").trim();

  const activeStudent =
    role === "parent"
      ? {
          email: child?.childEmail || "",
          key: user?.child_id || user?.childId || user?.child_roll_number || user?.childRollNumber || "",
          name: child?.childName || "",
          rollNumber: child?.childRollNumber || user?.child_roll_number || user?.childRollNumber || "",
        }
      : {
          email: user?.email || "",
          key: user?.student_id || user?.studentId || user?.id || user?.roll_number || user?.rollNumber || "",
          name: user?.full_name || "",
          rollNumber: user?.roll_number || user?.rollNumber || "",
        };

  const { data: liveClasses = [] } = useQuery({
    queryKey: ["live-classes"],
    queryFn: () => entities.LiveClass.list("-created_date"),
    initialData: [],
  });

  const { data: classAttendance = [] } = useQuery({
    queryKey: ["class-attendance"],
    queryFn: () => entities.ClassAttendance.list("-created_date"),
    initialData: [],
  });

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(new Date()), 30 * 1000);
    return () => window.clearInterval(intervalId);
  }, []);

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

  const nextClass = useMemo(() => getUpcomingLiveClass(scopedLiveClasses, now), [scopedLiveClasses, now]);

  useEffect(() => {
    if (!scopedLiveClasses.length) {
      setSelectedClassId("");
      return;
    }

    if (requestedClassId && scopedLiveClasses.some((liveClass) => String(liveClass.id) === String(requestedClassId))) {
      setSelectedClassId(String(requestedClassId));
      return;
    }

    const hasSelected = scopedLiveClasses.some((liveClass) => String(liveClass.id) === String(selectedClassId));
    if (!hasSelected) {
      setSelectedClassId(String(nextClass?.id || scopedLiveClasses[0].id));
    }
  }, [nextClass?.id, requestedClassId, scopedLiveClasses, selectedClassId]);

  const syncSelectedClass = (liveClassId) => {
    const nextClassId = String(liveClassId || "").trim();
    setSelectedClassId(nextClassId);

    const nextSearchParams = new URLSearchParams(searchParams);
    if (nextClassId) {
      nextSearchParams.set("class_id", nextClassId);
    } else {
      nextSearchParams.delete("class_id");
    }
    setSearchParams(nextSearchParams, { replace: true });
  };

  const selectedClass =
    scopedLiveClasses.find((liveClass) => String(liveClass.id) === String(selectedClassId)) || nextClass || scopedLiveClasses[0] || null;

  const selectedRuntimeStatus = selectedClass ? getLiveClassRuntimeStatus(selectedClass, now) : "scheduled";
  const selectedMeetingLink = String(selectedClass?.meeting_link || "").trim();
  const selectedRecordingLink = String(selectedClass?.recording_url || "").trim();
  const selectedAttendanceEntry = selectedClass ? findClassAttendanceEntry(classAttendance, selectedClass.id, activeStudent) : null;
  const selectedSummary = selectedClass
    ? summarizeLiveClass({ liveClass: selectedClass, enrollments, classAttendance })
    : { total: 0, joined: 0, present: 0, late: 0, absent: 0, attendanceRate: 0 };
  const selectedRoster = selectedClass ? getEnrolledStudentsForLiveClass(selectedClass, enrollments) : [];
  const joinedStudents = selectedClass
    ? classAttendance.filter((entry) => String(entry.class_id) === String(selectedClass.id) && entry.joined_at).slice(0, 5)
    : [];

  const liveCount = scopedLiveClasses.filter((liveClass) => getLiveClassRuntimeStatus(liveClass, now) === "live").length;
  const upcomingCount = scopedLiveClasses.filter((liveClass) => getLiveClassRuntimeStatus(liveClass, now) === "scheduled").length;
  const recordingCount = scopedLiveClasses.filter((liveClass) => hasRecording(liveClass)).length;

  const openRoomMutation = useMutation({
    mutationFn: async (liveClass) => {
      if (!String(liveClass?.meeting_link || "").trim()) {
        throw new Error("This room does not have a meeting link yet.");
      }

      if (role === "teacher" || role === "admin") {
        await ensureLiveClassStarted(liveClass, user?.email || "");
      }

      window.open(liveClass.meeting_link, "_blank", "noopener,noreferrer");
      return liveClass;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["live-classes"] });
      setStatusMessage("Room opened in a new tab.");
    },
    onError: (error) => setStatusMessage(error?.message || "Room could not be opened."),
  });

  const joinRoomMutation = useMutation({
    mutationFn: async (liveClass) => {
      if (!activeStudent.email) {
        throw new Error("No student identity is linked to this account yet.");
      }

      const result = await joinLiveClass({
        liveClass,
        student: activeStudent,
        joinedAt: new Date(),
        capturedBy: user?.email || activeStudent.email,
      });

      window.open(liveClass.meeting_link, "_blank", "noopener,noreferrer");
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["class-attendance"] });
      queryClient.invalidateQueries({ queryKey: ["attendance"] });
      setStatusMessage("Attendance captured and the room opened.");
    },
    onError: (error) => setStatusMessage(error?.message || "Join failed."),
  });

  const copyInvite = async () => {
    if (!selectedMeetingLink) {
      setStatusMessage("No meeting link is available for this room yet.");
      return;
    }

    try {
      await navigator.clipboard.writeText(selectedMeetingLink);
      setStatusMessage("Room link copied.");
    } catch {
      setStatusMessage("Copy failed. You can still open the room directly.");
    }
  };

  const canJoinRoom = role === "student" && Boolean(selectedMeetingLink) && selectedRuntimeStatus !== "completed" && isJoinWindowOpen(selectedClass || {}, now);
  const canHostRoom = (role === "teacher" || role === "admin") && Boolean(selectedMeetingLink) && selectedRuntimeStatus !== "completed";
  const canViewRoom = role === "parent" && Boolean(selectedMeetingLink);
  const canOpenRecording = Boolean(selectedRecordingLink);

  const primaryAction = (() => {
    if (!selectedClass) return null;
    if (canJoinRoom) {
      return {
        label: copy.primaryLabel,
        icon: PlayCircle,
        onClick: () => joinRoomMutation.mutate(selectedClass),
        disabled: joinRoomMutation.isPending,
      };
    }

    if (canHostRoom || canViewRoom) {
      return {
        label: copy.primaryLabel,
        icon: Video,
        onClick: () => openRoomMutation.mutate(selectedClass),
        disabled: openRoomMutation.isPending,
      };
    }

    if (canOpenRecording) {
      return {
        label: "Watch Recording",
        icon: Video,
        onClick: () => window.open(selectedRecordingLink, "_blank", "noopener,noreferrer"),
        disabled: false,
      };
    }

    return null;
  })();

  const statusCards = [
    { label: "Rooms", value: scopedLiveClasses.length },
    { label: "Live now", value: liveCount },
    { label: "Upcoming", value: upcomingCount },
    { label: "Recordings", value: recordingCount },
  ];

  return (
    <div className="space-y-6">
      <section className="rounded-[2rem] border border-slate-200 bg-white/90 p-5 shadow-sm backdrop-blur-sm sm:p-6 lg:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <h1 className="text-3xl font-bold text-blue-700">Virtual Classroom</h1>
            <p className="mt-1 text-slate-600">{copy.description}</p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {statusCards.map((item) => (
              <div key={item.label} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-center">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">{item.label}</p>
                <p className="mt-2 text-2xl font-bold text-slate-900">{item.value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {statusMessage ? (
        <Alert className="border-slate-200 bg-white/85 backdrop-blur-sm">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <AlertTitle>Classroom update</AlertTitle>
          <AlertDescription>{statusMessage}</AlertDescription>
        </Alert>
      ) : null}

      {nextClass ? (
        <Alert className="border-cyan-200 bg-cyan-50">
          <Radio className="h-4 w-4 text-cyan-600" />
          <AlertTitle>{getLiveClassCountdownLabel(nextClass, now)}</AlertTitle>
          <AlertDescription>
            {nextClass.subject_name || "Class"} - {nextClass.topic || "Online session"} at {formatLiveClassDateTime(nextClass)}.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Card className="border-slate-200 bg-white/90 shadow-sm backdrop-blur-sm">
          <CardContent className="p-5 sm:p-6">
            {selectedClass ? (
              <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className={getStatusBadgeClass(selectedRuntimeStatus)}>{selectedRuntimeStatus}</Badge>
                      <Badge variant="outline">{selectedClass.subject_name || "Subject"}</Badge>
                      {selectedAttendanceEntry ? <Badge className="bg-emerald-100 text-emerald-700">{String(selectedAttendanceEntry.status || "present").toLowerCase()}</Badge> : null}
                    </div>
                    <h2 className="mt-4 text-2xl font-bold text-slate-950 sm:text-3xl">{selectedClass.topic || selectedClass.subject_name || "Online class"}</h2>
                    <p className="mt-2 text-sm leading-7 text-slate-600">
                      {formatClassLabel(selectedClass)}
                      <span className="mx-2 text-slate-300">|</span>
                      {formatLiveClassDateTime(selectedClass)}
                    </p>
                  </div>
                  <div className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${accent} text-lg font-bold text-white shadow-lg`}>
                    {getInitials(selectedClass.teacher_name || user?.full_name)}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Attendance</p>
                    <p className="mt-2 text-2xl font-bold text-slate-900">{Math.round(selectedSummary.attendanceRate || 0)}%</p>
                    <p className="text-sm text-slate-500">{selectedSummary.joined || 0} joined learners</p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Roster</p>
                    <p className="mt-2 text-2xl font-bold text-slate-900">{selectedRoster.length}</p>
                    <p className="text-sm text-slate-500">Linked learners</p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Recording</p>
                    <p className="mt-2 text-2xl font-bold text-slate-900">{selectedRecordingLink ? "Ready" : "Pending"}</p>
                    <p className="text-sm text-slate-500">Post-class archive</p>
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                  {primaryAction ? (
                    <Button onClick={primaryAction.onClick} disabled={primaryAction.disabled} className={`bg-gradient-to-r ${accent} text-white hover:opacity-95`}>
                      <primaryAction.icon className="mr-2 h-4 w-4" />
                      {primaryAction.label}
                    </Button>
                  ) : null}
                  <Button variant="outline" onClick={copyInvite} disabled={!selectedMeetingLink}>
                    <Copy className="mr-2 h-4 w-4" />
                    Copy link
                  </Button>
                  {canOpenRecording ? (
                    <Button asChild variant="outline">
                      <a href={selectedRecordingLink} target="_blank" rel="noreferrer">
                        <Video className="mr-2 h-4 w-4" />
                        Watch recording
                      </a>
                    </Button>
                  ) : null}
                  <Button asChild variant="outline">
                    <Link to={role === "teacher" || role === "admin" ? createPageUrl("LiveSessions") : createPageUrl("LiveClasses")}>
                      <ExternalLink className="mr-2 h-4 w-4" />
                      Open full schedule
                    </Link>
                  </Button>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Class note</p>
                  <p className="mt-2 text-sm leading-7 text-slate-600">
                    {selectedClass.notes || "Use this room for a simple join flow, attendance tracking, and recording access after class."}
                  </p>
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                  <div>
                    <h3 className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-500">Joined recently</h3>
                    <div className="mt-3 space-y-3">
                      {joinedStudents.length > 0 ? (
                        joinedStudents.map((entry) => (
                          <div key={entry.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                            <p className="font-semibold text-slate-900">{entry.student_name || entry.student_email || "Student"}</p>
                            <p className="mt-1 text-sm text-slate-500">{String(entry.status || "present").toLowerCase()}</p>
                          </div>
                        ))
                      ) : (
                        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-500">No joined students yet.</div>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-500">Class summary</h3>
                    <div className="mt-3 space-y-3">
                      <div className="rounded-2xl border border-slate-200 bg-white p-4">
                        <p className="text-sm text-slate-500">Present</p>
                        <p className="mt-1 text-xl font-bold text-slate-900">{selectedSummary.present || 0}</p>
                      </div>
                      <div className="rounded-2xl border border-slate-200 bg-white p-4">
                        <p className="text-sm text-slate-500">Late</p>
                        <p className="mt-1 text-xl font-bold text-slate-900">{selectedSummary.late || 0}</p>
                      </div>
                      <div className="rounded-2xl border border-slate-200 bg-white p-4">
                        <p className="text-sm text-slate-500">Absent</p>
                        <p className="mt-1 text-xl font-bold text-slate-900">{selectedSummary.absent || 0}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
                <BookOpen className="mx-auto h-10 w-10 text-slate-400" />
                <h2 className="mt-4 text-xl font-semibold text-slate-900">No class selected</h2>
                <p className="mt-2 text-sm leading-7 text-slate-600">{copy.empty}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white/90 shadow-sm backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-slate-900">
              <Users className="h-5 w-5 text-indigo-600" />
              Room List
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {scopedLiveClasses.length > 0 ? (
              scopedLiveClasses.map((liveClass) => {
                const runtimeStatus = getLiveClassRuntimeStatus(liveClass, now);
                const isSelected = String(selectedClassId) === String(liveClass.id);
                const meetingLink = String(liveClass.meeting_link || "").trim();
                const archiveReady = hasRecording(liveClass);

                return (
                  <button
                    key={liveClass.id}
                    type="button"
                    onClick={() => syncSelectedClass(liveClass.id)}
                    className={`w-full rounded-2xl border p-4 text-left transition ${
                      isSelected
                        ? "border-indigo-300 bg-indigo-50 shadow-[0_12px_30px_rgba(79,70,229,0.10)]"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-slate-900">{liveClass.topic || liveClass.subject_name || "Online class"}</p>
                        <p className="mt-1 text-sm text-slate-500">{liveClass.subject_name || "Subject"}</p>
                      </div>
                      <Badge className={getStatusBadgeClass(runtimeStatus)}>{runtimeStatus}</Badge>
                    </div>

                    <div className="mt-3 flex items-center gap-2 text-sm text-slate-500">
                      <CalendarDays className="h-4 w-4" />
                      <span>{formatLiveClassDateTime(liveClass)}</span>
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-sm text-slate-500">
                      <Clock3 className="h-4 w-4" />
                      <span>{getLiveClassCountdownLabel(liveClass, now)}</span>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      {meetingLink ? <Badge className="bg-slate-100 text-slate-700">Link ready</Badge> : null}
                      {archiveReady ? <Badge className="bg-emerald-100 text-emerald-700">Recording</Badge> : null}
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
                <BookOpen className="mx-auto h-10 w-10 text-slate-400" />
                <h3 className="mt-4 text-lg font-semibold text-slate-900">No rooms yet</h3>
                <p className="mt-2 text-sm text-slate-600">{copy.empty}</p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <Button asChild>
                    <Link to={createPageUrl("ScheduleClass")}>
                      Create room
                      <PlayCircle className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link to={createPageUrl(role === "teacher" || role === "admin" ? "LiveSessions" : "LiveClasses")}>{copy.secondaryLabel}</Link>
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}



