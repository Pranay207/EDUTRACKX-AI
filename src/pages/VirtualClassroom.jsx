import React, { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Copy,
  ExternalLink,
  Hand,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  PlayCircle,
  Radio,
  Sparkles,
  Users,
  Video,
  VideoOff,
} from "lucide-react";
import { Link } from "react-router-dom";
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
import { useSearchParams } from "react-router-dom";

const ROLE_THEMES = {
  student: {
    badge: "border-cyan-400/25 bg-cyan-500/15 text-cyan-100",
    gradient: "from-cyan-500 via-blue-500 to-indigo-600",
    glow: "bg-cyan-400/20",
    accent: "text-cyan-200",
    title: "Student room",
    summary: "Join live classes, raise your hand, and keep attendance tied to every session.",
    empty: "Students will see their rooms here once teachers schedule a class.",
    primaryLabel: "Join Room",
    secondaryLabel: "Browse Classes",
  },
  teacher: {
    badge: "border-emerald-400/25 bg-emerald-500/15 text-emerald-100",
    gradient: "from-emerald-500 via-teal-500 to-cyan-600",
    glow: "bg-emerald-400/20",
    accent: "text-emerald-200",
    title: "Teacher control room",
    summary: "Host a school-first session with attendance, recordings, and post-class follow-up.",
    empty: "Teachers can launch their first room once a subject is linked and a meeting link is added.",
    primaryLabel: "Host Room",
    secondaryLabel: "Open Live Sessions",
  },
  parent: {
    badge: "border-fuchsia-400/25 bg-fuchsia-500/15 text-fuchsia-100",
    gradient: "from-fuchsia-500 via-pink-500 to-violet-600",
    glow: "bg-fuchsia-400/20",
    accent: "text-fuchsia-200",
    title: "Parent viewer",
    summary: "Watch the live schedule, review recordings, and follow the class without the teacher tools.",
    empty: "Parents see the room once a child is linked to classes in the portal.",
    primaryLabel: "View Room",
    secondaryLabel: "Browse Classes",
  },
  admin: {
    badge: "border-violet-400/25 bg-violet-500/15 text-violet-100",
    gradient: "from-violet-500 via-indigo-500 to-blue-600",
    glow: "bg-violet-400/20",
    accent: "text-violet-200",
    title: "Admin studio",
    summary: "Oversee every class room, monitor activity, and step into teacher controls when needed.",
    empty: "Admins can manage rooms after live classes are scheduled by staff.",
    primaryLabel: "Open Room",
    secondaryLabel: "Open Live Sessions",
  },
};

const CONTROL_TOGGLES = [
  { key: "mic", label: "Microphone", detail: "Audio ready", icon: Mic, offIcon: MicOff },
  { key: "camera", label: "Camera", detail: "Video ready", icon: Video, offIcon: VideoOff },
  { key: "share", label: "Screen share", detail: "Present slides", icon: MonitorUp, offIcon: MonitorUp },
  { key: "chat", label: "Chat", detail: "Messages on", icon: MessageSquare, offIcon: MessageSquare },
  { key: "hand", label: "Raise hand", detail: "Student signal", icon: Hand, offIcon: Hand },
];

function getStatusBadgeClass(status) {
  if (status === "live") return "bg-red-100 text-red-700";
  if (status === "completed") return "bg-slate-100 text-slate-700";
  if (status === "ended") return "bg-amber-100 text-amber-700";
  return "bg-blue-100 text-blue-700";
}

function getInitials(name) {
  return String(name || "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("") || "ET";
}

function getWorkflowToneClass(state) {
  if (state === "done") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (state === "active") return "border-cyan-200 bg-cyan-50 text-cyan-700";
  if (state === "pending") return "border-amber-200 bg-amber-50 text-amber-700";
  return "border-slate-200 bg-slate-50 text-slate-600";
}

function getWorkflowIconClass(state) {
  if (state === "done") return "bg-emerald-100 text-emerald-700";
  if (state === "active") return "bg-cyan-100 text-cyan-700";
  if (state === "pending") return "bg-amber-100 text-amber-700";
  return "bg-slate-200 text-slate-500";
}

function formatClassLabel(liveClass = {}) {
  return [liveClass.class_name, liveClass.section_name].filter(Boolean).join(" / ") || "All linked learners";
}

function getWorkflowProgress(workflowSteps = []) {
  if (!workflowSteps.length) {
    return 0;
  }

  const completedCount = workflowSteps.filter((step) => step.state === "done").length;
  return Math.round((completedCount / workflowSteps.length) * 100);
}

function ControlToggle({ active, icon: Icon, offIcon: OffIcon, label, detail, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-left transition ${
        active
          ? "border-white/12 bg-white/10 text-white hover:bg-white/14"
          : "border-white/8 bg-white/5 text-white/72 hover:bg-white/8 hover:text-white"
      }`}
    >
      <div className="flex items-center gap-3">
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${active ? "bg-white/10" : "bg-white/6"}`}>
          {active ? <Icon className="h-4 w-4" /> : <OffIcon className="h-4 w-4" />}
        </div>
        <div>
          <p className="text-sm font-semibold">{label}</p>
          <p className="text-xs text-white/50">{detail}</p>
        </div>
      </div>
      <span
        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] ${
          active ? "bg-emerald-500/15 text-emerald-200" : "bg-white/6 text-white/40"
        }`}
      >
        {active ? "On" : "Off"}
      </span>
    </button>
  );
}

export default function VirtualClassroom() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const role = normalizeRole(user?.role);
  const theme = ROLE_THEMES[role] || ROLE_THEMES.student;
  const academic = useAcademicEntities();
  const { subjects, enrollments } = academic;
  const child = role === "parent" ? buildParentChildSnapshot({ user, ...academic }) : null;
  const [now, setNow] = useState(() => new Date());
  const [selectedClassId, setSelectedClassId] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [roomControls, setRoomControls] = useState({
    mic: true,
    camera: true,
    share: false,
    chat: true,
    hand: false,
  });
  const requestedClassId = String(searchParams.get("class_id") || searchParams.get("classId") || "").trim();

  const activeStudent =
    role === "parent"
      ? {
          email: child?.childEmail || "",
          key: user?.child_id || user?.childId || "",
          name: child?.childName || "",
        }
      : {
          email: user?.email || "",
          key: user?.id || "",
          name: user?.full_name || "",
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

    if (
      requestedClassId &&
      scopedLiveClasses.some((liveClass) => String(liveClass.id) === String(requestedClassId))
    ) {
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
    scopedLiveClasses.find((liveClass) => String(liveClass.id) === String(selectedClassId)) ||
    nextClass ||
    scopedLiveClasses[0] ||
    null;

  const selectedRuntimeStatus = selectedClass ? getLiveClassRuntimeStatus(selectedClass, now) : "scheduled";
  const selectedMeetingLink = String(selectedClass?.meeting_link || "").trim();
  const selectedRecordingLink = String(selectedClass?.recording_url || "").trim();
  const selectedAttendanceEntry = selectedClass
    ? findClassAttendanceEntry(classAttendance, selectedClass.id, activeStudent)
    : null;
  const selectedSummary = selectedClass
    ? summarizeLiveClass({
        liveClass: selectedClass,
        enrollments,
        classAttendance,
      })
    : { total: 0, joined: 0, present: 0, late: 0, absent: 0, attendanceRate: 0 };
  const selectedRoster = selectedClass ? getEnrolledStudentsForLiveClass(selectedClass, enrollments) : [];
  const joinedStudents = selectedClass
    ? classAttendance
        .filter((entry) => String(entry.class_id) === String(selectedClass.id) && entry.joined_at)
        .slice(0, 6)
    : [];
  const waitingStudents = selectedClass
    ? selectedRoster
        .filter(
          (student) =>
            !classAttendance.some(
              (entry) =>
                String(entry.class_id) === String(selectedClass.id) &&
                (String(entry.student_email || "").toLowerCase() === String(student.email || "").toLowerCase() ||
                  String(entry.student_id || "") === String(student.key || ""))
            )
        )
        .slice(0, 6)
    : [];

  const liveCount = scopedLiveClasses.filter((liveClass) => getLiveClassRuntimeStatus(liveClass, now) === "live").length;
  const upcomingCount = scopedLiveClasses.filter((liveClass) => getLiveClassRuntimeStatus(liveClass, now) === "scheduled").length;
  const recordingCount = scopedLiveClasses.filter((liveClass) => hasRecording(liveClass)).length;

  const roomStats = [
    { label: "Rooms", value: scopedLiveClasses.length, tone: "text-white" },
    { label: "Live now", value: liveCount, tone: "text-rose-200" },
    { label: "Upcoming", value: upcomingCount, tone: "text-cyan-200" },
    { label: "Recordings", value: recordingCount, tone: "text-emerald-200" },
  ];
  const isParentView = role === "parent";
  const parentSessionHistory = scopedLiveClasses.slice(-5).reverse();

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
      setStatusMessage("Copy failed. You can still use the open button.");
    }
  };

  const canJoinRoom =
    role === "student" &&
    Boolean(selectedMeetingLink) &&
    selectedRuntimeStatus !== "completed" &&
    isJoinWindowOpen(selectedClass || {}, now);
  const canHostRoom = (role === "teacher" || role === "admin") && Boolean(selectedMeetingLink) && selectedRuntimeStatus !== "completed";
  const canViewRoom = role === "parent" && Boolean(selectedMeetingLink);
  const canOpenRecording = Boolean(selectedRecordingLink);

  const workflowSteps = useMemo(() => {
    if (!selectedClass) {
      return [];
    }

    const reminderSent = Boolean(selectedClass.reminder_sent_at);
    const classStarted = selectedRuntimeStatus === "live" || selectedRuntimeStatus === "ended" || Boolean(selectedClass.live_started_at);
    const classFinished = selectedRuntimeStatus === "completed";
    const hasAttendanceMovement = Boolean(selectedAttendanceEntry?.joined_at || selectedSummary.joined > 0);
    const hasArchive = Boolean(selectedRecordingLink);
    const joinWindowOpen = isJoinWindowOpen(selectedClass, now);

    return [
      {
        key: "schedule",
        title: "Schedule",
        detail: "Class is saved on the EduTrackX calendar.",
        state: "done",
        status: "Planned",
        icon: CalendarDays,
      },
      {
        key: "notify",
        title: "Notify",
        detail: reminderSent ? "Students were reminded ahead of time." : "Enrollment alerts are queued from the saved class.",
        state: reminderSent ? "done" : "pending",
        status: reminderSent ? "Sent" : "Queued",
        icon: Radio,
      },
      {
        key: "join",
        title: "Join",
        detail: classStarted || joinWindowOpen ? "The classroom can be entered from the live window." : "Join window will open before class starts.",
        state: classStarted || joinWindowOpen ? "active" : "upcoming",
        status: classStarted || joinWindowOpen ? (selectedRuntimeStatus === "live" ? "Open" : "Ready") : "Upcoming",
        icon: PlayCircle,
      },
      {
        key: "attendance",
        title: "Attendance",
        detail: hasAttendanceMovement
          ? `${selectedSummary.joined}/${selectedSummary.total} attendance signals captured.`
          : "Attendance will auto-capture when students join.",
        state: hasAttendanceMovement || classFinished ? "done" : "upcoming",
        status: hasAttendanceMovement ? "Captured" : classFinished ? "Final" : "Waiting",
        icon: Users,
      },
      {
        key: "recording",
        title: "Archive",
        detail: hasArchive
          ? "Recording is ready in Study Materials."
          : "Teacher can paste the recording link after class.",
        state: hasArchive ? "done" : classFinished ? "pending" : "upcoming",
        status: hasArchive ? "Ready" : classFinished ? "Pending" : "Waiting",
        icon: Video,
      },
    ];
  }, [
    now,
    selectedAttendanceEntry?.joined_at,
    selectedClass,
    selectedRecordingLink,
    selectedRuntimeStatus,
    selectedSummary.joined,
    selectedSummary.total,
  ]);

  const selectedRoomLabel = selectedClass ? formatClassLabel(selectedClass) : "No room selected";
  const workflowProgress = getWorkflowProgress(workflowSteps);
  const heroHighlights = [
    {
      label: "Attendance-first",
      value: "Join actions flow straight into class records.",
    },
    {
      label: "Recording archive",
      value: "Session recordings appear in Study Materials.",
    },
    {
      label: "Parent visibility",
      value: "Families can follow the class without driving the room.",
    },
  ];

  const primaryAction = (() => {
    if (!selectedClass) return null;
    if (canJoinRoom) {
      return {
        label: theme.primaryLabel,
        icon: PlayCircle,
        onClick: () => joinRoomMutation.mutate(selectedClass),
        disabled: joinRoomMutation.isPending,
      };
    }

    if (canHostRoom) {
      return {
        label: theme.primaryLabel,
        icon: Video,
        onClick: () => openRoomMutation.mutate(selectedClass),
        disabled: openRoomMutation.isPending,
      };
    }

    if (canViewRoom) {
      return {
        label: theme.primaryLabel,
        icon: ExternalLink,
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

    return {
      label: selectedClassStatusFallback(role),
      icon: ArrowRight,
      onClick: null,
      disabled: true,
    };
  })();

  function selectedClassStatusFallback(currentRole) {
    if (currentRole === "teacher" || currentRole === "admin") return "Open Live Sessions";
    if (currentRole === "student") return "Join when live";
    return "View Schedule";
  }

  if (isParentView) {
    return (
      <div className="space-y-6">
        <section className="overflow-hidden rounded-[2.5rem] border border-slate-200/80 bg-white/90 p-6 shadow-[0_30px_90px_rgba(15,23,42,0.12)] backdrop-blur-xl sm:p-8">
          <div className="grid gap-8 xl:grid-cols-[1.05fr_0.95fr] xl:items-center">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-fuchsia-200 bg-fuchsia-50 px-4 py-2 text-fuchsia-700">
                <Sparkles className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-[0.28em]">Parent-safe class view</span>
              </div>
              <p className="mt-6 text-xs font-semibold uppercase tracking-[0.34em] text-slate-500">Read-only classroom</p>
              <h1 className="mt-4 max-w-4xl text-4xl font-black leading-[0.95] tracking-tight text-slate-950 sm:text-5xl xl:text-6xl">
                Track the live class without stepping into the teaching room.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-slate-600 sm:text-lg">
                This view is designed for parents only. You can review the schedule, attendance, and recording status while the teacher and student use the live room.
              </p>

              <div className="mt-6 grid gap-3 md:grid-cols-3">
                <div className="rounded-[1.35rem] border border-slate-200 bg-white p-4 shadow-[0_10px_30px_rgba(15,23,42,0.05)]">
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Attendance</p>
                  <p className="mt-2 text-sm leading-7 text-slate-700">See whether your child joined, was late, or was marked absent.</p>
                </div>
                <div className="rounded-[1.35rem] border border-slate-200 bg-white p-4 shadow-[0_10px_30px_rgba(15,23,42,0.05)]">
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Recording</p>
                  <p className="mt-2 text-sm leading-7 text-slate-700">Open the recording after class when the teacher saves it.</p>
                </div>
                <div className="rounded-[1.35rem] border border-slate-200 bg-white p-4 shadow-[0_10px_30px_rgba(15,23,42,0.05)]">
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Privacy</p>
                  <p className="mt-2 text-sm leading-7 text-slate-700">No mic, camera, host, or room queue controls appear here.</p>
                </div>
              </div>

              <div className="mt-7 flex flex-wrap gap-3">
                <Button asChild className={`rounded-full bg-gradient-to-r ${theme.gradient} px-5 py-3 text-white shadow-[0_18px_50px_rgba(59,130,246,0.18)] hover:opacity-95`}>
                  <Link to={createPageUrl("ParentDashboard")}>Back to parent dashboard</Link>
                </Button>
                {selectedRecordingLink ? (
                  <Button
                    variant="outline"
                    className="rounded-full border-slate-200 bg-white px-5 py-3 text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                    onClick={() => window.open(selectedRecordingLink, "_blank", "noopener,noreferrer")}
                  >
                    Open recording
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="rounded-[2rem] border border-slate-200 bg-slate-950 p-5 text-white shadow-[0_24px_60px_rgba(15,23,42,0.24)]">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.28em] text-white/35">Selected class</p>
                  <h2 className="mt-2 text-2xl font-black leading-tight">{selectedClass?.topic || selectedClass?.subject_name || "No class selected"}</h2>
                  <p className="mt-2 text-sm leading-7 text-white/60">{selectedClass?.subject_name || "Subject"} - {formatLiveClassDateTime(selectedClass || {})}</p>
                </div>
                <Badge className={getStatusBadgeClass(selectedRuntimeStatus)}>{selectedRuntimeStatus}</Badge>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <CalendarDays className="h-4 w-4 text-cyan-300" />
                  <p className="mt-3 text-xs uppercase tracking-[0.24em] text-white/35">Class label</p>
                  <p className="mt-1 text-sm font-semibold text-white">{selectedClass ? [selectedClass.class_name, selectedClass.section_name].filter(Boolean).join(" / ") || "General" : "No class selected"}</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <Clock3 className="h-4 w-4 text-fuchsia-300" />
                  <p className="mt-3 text-xs uppercase tracking-[0.24em] text-white/35">Schedule</p>
                  <p className="mt-1 text-sm font-semibold text-white">{selectedClass ? getLiveClassCountdownLabel(selectedClass, now) : "Waiting for a class"}</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <Video className="h-4 w-4 text-emerald-300" />
                  <p className="mt-3 text-xs uppercase tracking-[0.24em] text-white/35">Recording</p>
                  <p className="mt-1 text-sm font-semibold text-white">{selectedRecordingLink ? "Ready" : "Pending"}</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <BookOpen className="h-4 w-4 text-amber-300" />
                  <p className="mt-3 text-xs uppercase tracking-[0.24em] text-white/35">Attendance</p>
                  <p className="mt-1 text-sm font-semibold text-white">{Math.round(selectedSummary.attendanceRate || 0)}%</p>
                </div>
              </div>

              <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-white/35">Parent note</p>
                <p className="mt-2 text-sm leading-7 text-white/68">
                  Teachers manage the room, students join the class, and parents monitor the result. This keeps the classroom private and the dashboard focused.
                </p>
              </div>
            </div>
          </div>
        </section>

        <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
          <Card className="bg-white/90 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-indigo-600" />
                Class tracker history
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {parentSessionHistory.length > 0 ? (
                parentSessionHistory.map((liveClass) => {
                  const runtimeStatus = getLiveClassRuntimeStatus(liveClass, now);
                  const recordingReady = hasRecording(liveClass);

                  return (
                    <div key={liveClass.id} className="rounded-2xl border border-slate-200 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-slate-900">{liveClass.topic || liveClass.subject_name || "Online class"}</p>
                          <p className="mt-1 text-sm text-slate-500">
                            {liveClass.subject_name || "Subject"} - {formatLiveClassDateTime(liveClass)}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Badge className={getStatusBadgeClass(runtimeStatus)}>{runtimeStatus}</Badge>
                          <Badge className={recordingReady ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-700"}>
                            {recordingReady ? "Recording ready" : "Recording pending"}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-sm text-slate-500">No online class history is visible yet.</p>
              )}
            </CardContent>
          </Card>

          <Card className="bg-white/90 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-rose-600" />
                Parent permissions
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                "View live schedule and attendance",
                "Open teacher-approved recordings",
                "Read communication updates from the school",
                "No teaching controls or student-room actions",
              ].map((item) => (
                <div key={item} className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                  {item}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[2.5rem] border border-slate-200/70 bg-white/90 p-6 shadow-[0_30px_90px_rgba(15,23,42,0.12)] backdrop-blur-xl sm:p-8">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.09),_transparent_28%),radial-gradient(circle_at_top_right,_rgba(168,85,247,0.08),_transparent_26%),linear-gradient(180deg,_rgba(255,255,255,0.9),_rgba(248,250,252,0.96))]" />
        <div className="relative grid gap-8 xl:grid-cols-[1.08fr_0.92fr] xl:items-center">
          <div className="max-w-3xl">
            <div className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 backdrop-blur ${theme.badge}`}>
              <Sparkles className="h-4 w-4" />
              <span className="text-xs font-semibold uppercase tracking-[0.28em]">EduTrackX Live</span>
            </div>
            <p className="mt-6 text-xs font-semibold uppercase tracking-[0.34em] text-slate-500">Virtual classroom</p>
            <h1 className="mt-4 max-w-4xl text-4xl font-black leading-[0.95] tracking-tight text-slate-950 sm:text-5xl xl:text-6xl">
              A classroom studio for schools that need
              <span className={`block bg-gradient-to-r ${theme.gradient} bg-clip-text text-transparent`}>
                attendance, recordings, and calm control.
              </span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-8 text-slate-600 sm:text-lg">
              Create one room, notify the right learners, and keep every session tied to attendance, recordings, and a clear post-class flow.
            </p>

            <div className="mt-6 grid gap-3 md:grid-cols-3">
              {heroHighlights.map((item) => (
                <div key={item.label} className="rounded-[1.35rem] border border-slate-200/80 bg-white/90 p-4 shadow-[0_10px_30px_rgba(15,23,42,0.05)]">
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">{item.label}</p>
                  <p className="mt-2 text-sm leading-7 text-slate-700">{item.value}</p>
                </div>
              ))}
            </div>

            <div className="mt-7 flex flex-wrap gap-3">
              <Button
                onClick={() => {
                  if (!selectedClass) return;
                  if (primaryAction?.onClick) primaryAction.onClick();
                }}
                disabled={!selectedClass || primaryAction?.disabled}
                className={`rounded-full bg-gradient-to-r ${theme.gradient} px-5 py-3 text-white shadow-[0_18px_50px_rgba(59,130,246,0.22)] hover:opacity-95`}
              >
                {primaryAction ? (
                  <>
                    <primaryAction.icon className="mr-2 h-4 w-4" />
                    {primaryAction.label}
                  </>
                ) : (
                  <>
                    <PlayCircle className="mr-2 h-4 w-4" />
                    Open Room
                  </>
                )}
              </Button>
              <Button
                asChild
                variant="outline"
                className="rounded-full border-slate-200 bg-white px-5 py-3 text-slate-700 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
              >
                <Link to={selectedClass ? createPageUrl("LiveClasses") : createPageUrl("ScheduleClass")}>{theme.secondaryLabel}</Link>
              </Button>
            </div>
          </div>

          <div className="rounded-[2rem] border border-slate-200/70 bg-slate-950 p-5 text-white shadow-[0_24px_60px_rgba(15,23,42,0.24)]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.28em] text-white/40">Selected room</p>
                <h2 className="mt-2 text-2xl font-black leading-tight text-white">
                  {selectedClass?.topic || selectedClass?.subject_name || "No room selected"}
                </h2>
                <p className="mt-2 text-sm leading-7 text-white/58">{selectedRoomLabel}</p>
              </div>
              <Badge className={getStatusBadgeClass(selectedRuntimeStatus)}>{selectedRuntimeStatus}</Badge>
            </div>

            <div className="mt-5 rounded-[1.6rem] border border-white/10 bg-white/5 p-4 backdrop-blur">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.26em] text-white/40">Workflow progress</p>
                  <p className="mt-1 text-lg font-semibold text-white">{workflowProgress}% complete</p>
                </div>
                <div className="text-right">
                  <p className="text-xs uppercase tracking-[0.26em] text-white/35">Next milestone</p>
                  <p className="mt-1 text-sm font-semibold text-white/78">{selectedClass ? getLiveClassCountdownLabel(selectedClass, now) : "Waiting for a class"}</p>
                </div>
              </div>

              <div className="mt-4 h-2 rounded-full bg-white/10">
                <div className={`h-2 rounded-full bg-gradient-to-r ${theme.gradient}`} style={{ width: `${workflowProgress}%` }} />
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                  <p className="text-xs uppercase tracking-[0.24em] text-white/38">Joined</p>
                  <p className="mt-2 text-2xl font-black text-white">{selectedSummary.joined || 0}</p>
                  <p className="text-xs text-white/50">Attendance captured</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                  <p className="text-xs uppercase tracking-[0.24em] text-white/38">Present</p>
                  <p className="mt-2 text-2xl font-black text-white">{selectedSummary.present || 0}</p>
                  <p className="text-xs text-white/50">On time or in class</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                  <p className="text-xs uppercase tracking-[0.24em] text-white/38">Archive</p>
                  <p className="mt-2 text-2xl font-black text-white">{selectedRecordingLink ? "Ready" : "Pending"}</p>
                  <p className="text-xs text-white/50">Recording handoff</p>
                </div>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {roomStats.map((stat) => (
                <div key={stat.label} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-white/35">{stat.label}</p>
                  <p className={`mt-2 text-2xl font-black ${stat.tone}`}>{stat.value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {statusMessage ? (
        <Alert className="border-slate-200 bg-white/85 backdrop-blur-sm">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <AlertTitle>Room update</AlertTitle>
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

      {selectedClass ? (
        <Card className="overflow-hidden border-slate-200 bg-white/85 backdrop-blur-sm">
          <CardContent className="p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.28em] text-slate-400">EduTrackX workflow</p>
                <h2 className="mt-2 text-2xl font-black text-slate-900">
                  {selectedClass.topic || selectedClass.subject_name || "Online class"} lifecycle
                </h2>
                <p className="mt-2 max-w-3xl text-sm leading-7 text-slate-600">
                  One room, one flow: EduTrackX keeps the class scheduled, nudges students, captures attendance, and pushes the recording into the archive.
                </p>
              </div>
              <Badge className="rounded-full border-slate-200 bg-slate-100 px-3 py-1 text-slate-700">
                {selectedRuntimeStatus === "live"
                  ? "Live capture on"
                  : selectedRuntimeStatus === "completed"
                    ? "Archive ready"
                    : "Auto workflow"}
              </Badge>
            </div>

            <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
              {workflowSteps.map((step) => (
                <div key={step.key} className={`rounded-2xl border p-4 ${getWorkflowToneClass(step.state)}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${getWorkflowIconClass(step.state)}`}>
                      <step.icon className="h-4 w-4" />
                    </div>
                    <Badge className="border-0 bg-white/70 text-[11px] font-semibold uppercase tracking-[0.22em] text-current">
                      {step.status}
                    </Badge>
                  </div>
                  <p className="mt-4 text-sm font-semibold uppercase tracking-[0.24em]">{step.title}</p>
                  <p className="mt-2 text-sm leading-7 text-current/75">{step.detail}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1.25fr_0.75fr]">
        <Card className="overflow-hidden bg-slate-950 text-white shadow-[0_24px_80px_rgba(15,23,42,0.22)]">
          <CardContent className="p-0">
            <div className="relative min-h-[560px] overflow-hidden bg-[radial-gradient(circle_at_top_left,_rgba(56,189,248,0.26),_transparent_32%),radial-gradient(circle_at_bottom_right,_rgba(168,85,247,0.22),_transparent_28%),linear-gradient(140deg,rgba(15,23,42,0.98),rgba(15,23,42,0.82))]">
              <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(15,23,42,0.18),rgba(15,23,42,0.74))]" />
              <div className="relative flex h-full flex-col p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className={getStatusBadgeClass(selectedRuntimeStatus)}>{selectedRuntimeStatus}</Badge>
                    {selectedClass ? (
                      <Badge className="border-white/10 bg-white/10 text-white/82">{selectedClass.subject_name || "Subject"}</Badge>
                    ) : null}
                    {selectedAttendanceEntry ? (
                      <Badge className="border-emerald-400/20 bg-emerald-500/15 text-emerald-100">
                        {String(selectedAttendanceEntry.status || "").toLowerCase()}
                      </Badge>
                    ) : null}
                  </div>
                  <div className="text-right">
                    <p className="text-xs uppercase tracking-[0.26em] text-white/35">Selected room</p>
                    <p className="mt-1 text-sm text-white/72">{selectedClass?.topic || selectedClass?.subject_name || "No room selected"}</p>
                  </div>
                </div>

                <div className="mt-6 grid flex-1 gap-5 xl:grid-cols-[1.06fr_0.94fr]">
                  <div className="rounded-[2rem] border border-white/10 bg-white/7 p-5 backdrop-blur-md">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-white/38">Stage</p>
                        <h2 className="mt-2 text-3xl font-black leading-tight">
                          {selectedClass?.topic || selectedClass?.subject_name || "No class selected"}
                        </h2>
                        <p className="mt-2 text-sm leading-7 text-white/60">
                          {selectedClass?.subject_name || "Subject"} - {selectedClass ? formatLiveClassDateTime(selectedClass) : "Time unavailable"}
                        </p>
                      </div>
                      <div className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.24em] ${theme.badge}`}>
                        {theme.title}
                      </div>
                    </div>

                    <div className="mt-6 flex min-h-[320px] flex-col justify-between overflow-hidden rounded-[1.75rem] border border-white/10 bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.18),_transparent_28%),radial-gradient(circle_at_bottom_right,_rgba(34,197,94,0.12),_transparent_28%),linear-gradient(145deg,rgba(15,23,42,0.96),rgba(30,41,59,0.96))] p-5">
                      <div className="flex items-center justify-between gap-3 text-white/70">
                        <div className="flex items-center gap-2">
                          <Radio className="h-4 w-4 text-rose-400" />
                          <span className="text-xs font-semibold uppercase tracking-[0.32em]">Live classroom</span>
                        </div>
                        <div className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-200">
                          {selectedClass ? getLiveClassCountdownLabel(selectedClass, now) : "Awaiting class"}
                        </div>
                      </div>

                      <div className="mt-8">
                        <p className="text-sm uppercase tracking-[0.28em] text-white/38">Host</p>
                        <div className="mt-3 flex items-center gap-4">
                          <div className={`flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br ${theme.gradient} text-xl font-black text-white shadow-[0_18px_45px_rgba(15,23,42,0.35)]`}>
                            {selectedClass?.teacher_name ? getInitials(selectedClass.teacher_name) : "ET"}
                          </div>
                          <div>
                            <p className="text-lg font-bold text-white">{selectedClass?.teacher_name || user?.full_name || "Teacher host"}</p>
                            <p className="text-sm text-white/55">{selectedClass?.subject_name || "Waiting for the class to begin"}</p>
                          </div>
                        </div>
                      </div>

                      <div className="mt-8 grid gap-3 sm:grid-cols-3">
                        <div className="rounded-2xl border border-white/10 bg-white/6 p-4">
                          <p className="text-xs uppercase tracking-[0.24em] text-white/38">Joined</p>
                          <p className="mt-2 text-2xl font-black text-white">{selectedSummary.joined || 0}</p>
                          <p className="text-xs text-white/50">Captured attendance</p>
                        </div>
                        <div className="rounded-2xl border border-white/10 bg-white/6 p-4">
                          <p className="text-xs uppercase tracking-[0.24em] text-white/38">Present</p>
                          <p className="mt-2 text-2xl font-black text-white">{selectedSummary.present || 0}</p>
                          <p className="text-xs text-white/50">On time or in class</p>
                        </div>
                        <div className="rounded-2xl border border-white/10 bg-white/6 p-4">
                          <p className="text-xs uppercase tracking-[0.24em] text-white/38">Attendance</p>
                          <p className="mt-2 text-2xl font-black text-white">{Math.round(selectedSummary.attendanceRate || 0)}%</p>
                          <p className="text-xs text-white/50">Room completion</p>
                        </div>
                      </div>

                      <div className="mt-6 flex flex-wrap gap-2">
                        {joinedStudents.length > 0 ? (
                          joinedStudents.map((entry) => (
                            <span
                              key={entry.id}
                              className="rounded-full border border-white/10 bg-white/8 px-3 py-1.5 text-sm text-white/75"
                            >
                              {entry.student_name || entry.student_email || "Student"}
                            </span>
                          ))
                        ) : (
                          <span className="rounded-full border border-dashed border-white/14 bg-white/6 px-3 py-1.5 text-sm text-white/50">
                            No one has joined yet
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[2rem] border border-white/10 bg-white/7 p-5 backdrop-blur-md">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-white/38">Room controls</p>
                        <h3 className="mt-2 text-xl font-bold text-white">Preview controls</h3>
                      </div>
                      <Badge className={theme.badge}>{role}</Badge>
                    </div>

                    <div className="mt-4 space-y-2">
                      {CONTROL_TOGGLES.map((control) => (
                        <ControlToggle
                          key={control.key}
                          active={roomControls[control.key]}
                          icon={control.icon}
                          offIcon={control.offIcon}
                          label={control.label}
                          detail={control.detail}
                          onClick={() =>
                            setRoomControls((current) => ({
                              ...current,
                              [control.key]: !current[control.key],
                            }))
                          }
                        />
                      ))}
                    </div>

                    <div className="mt-5 space-y-3">
                      {primaryAction ? (
                        <Button
                          onClick={() => {
                            if (primaryAction.onClick) primaryAction.onClick();
                          }}
                          disabled={primaryAction.disabled}
                          className={`w-full rounded-2xl bg-gradient-to-r ${theme.gradient} py-6 text-white hover:opacity-95`}
                        >
                          <primaryAction.icon className="mr-2 h-4 w-4" />
                          {primaryAction.label}
                        </Button>
                      ) : null}

                      <Button
                        variant="outline"
                        className="w-full rounded-2xl border-white/12 bg-white/6 py-6 text-white hover:bg-white/10 hover:text-white"
                        onClick={copyInvite}
                        disabled={!selectedMeetingLink}
                      >
                        <Copy className="mr-2 h-4 w-4" />
                        Copy invite
                      </Button>

                      {canOpenRecording ? (
                        <Button asChild variant="outline" className="w-full rounded-2xl border-white/12 bg-white/6 py-6 text-white hover:bg-white/10 hover:text-white">
                          <a href={selectedRecordingLink} target="_blank" rel="noreferrer">
                            <Video className="mr-2 h-4 w-4" />
                            Watch recording
                          </a>
                        </Button>
                      ) : null}

                      <Button asChild variant="outline" className="w-full rounded-2xl border-white/12 bg-white/6 py-6 text-white hover:bg-white/10 hover:text-white">
                        <Link
                          to={
                            role === "teacher" || role === "admin"
                              ? createPageUrl("LiveSessions")
                              : createPageUrl("LiveClasses")
                          }
                        >
                          <ExternalLink className="mr-2 h-4 w-4" />
                          Open current workflow
                        </Link>
                      </Button>
                    </div>

                    <div className="mt-5 rounded-[1.5rem] border border-white/10 bg-slate-950/45 p-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.24em] text-white/38">Room note</p>
                      <p className="mt-2 text-sm leading-7 text-white/62">
                        {selectedClass?.notes ||
                          theme.summary ||
                          "This room is ready for a school-focused video class experience with attendance and recordings."}
                      </p>
                    </div>

                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-2xl border border-white/10 bg-white/6 p-4">
                        <p className="text-xs uppercase tracking-[0.24em] text-white/38">Waiting room</p>
                        <p className="mt-2 text-2xl font-black text-white">{waitingStudents.length}</p>
                        <p className="text-xs text-white/50">Students not joined</p>
                      </div>
                      <div className="rounded-2xl border border-white/10 bg-white/6 p-4">
                        <p className="text-xs uppercase tracking-[0.24em] text-white/38">Recording</p>
                        <p className="mt-2 text-2xl font-black text-white">{selectedRecordingLink ? "Ready" : "Pending"}</p>
                        <p className="text-xs text-white/50">After class archive</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white/85 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-indigo-600" />
              Room Queue
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {scopedLiveClasses.length > 0 ? (
              scopedLiveClasses.map((liveClass) => {
                const runtimeStatus = getLiveClassRuntimeStatus(liveClass, now);
                const isSelected = String(selectedClassId) === String(liveClass.id);
                const meetingLink = String(liveClass.meeting_link || "").trim();
                const hasArchive = hasRecording(liveClass);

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
                      <div>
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
                      {hasArchive ? <Badge className="bg-emerald-100 text-emerald-700">Recording</Badge> : null}
                      {isSelected ? <Badge className="bg-indigo-100 text-indigo-700">Selected</Badge> : null}
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
                <BookOpen className="mx-auto h-10 w-10 text-slate-400" />
                <h3 className="mt-4 text-lg font-semibold text-slate-900">No rooms yet</h3>
                <p className="mt-2 text-sm text-slate-600">{theme.empty}</p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <Button asChild>
                    <Link to={createPageUrl("ScheduleClass")}>
                      Create room
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link to={createPageUrl("LiveClasses")}>Open live classes</Link>
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        {[
          {
            icon: Users,
            title: "Attendance-first",
            text: "Every join action can flow into class attendance and later into the broader attendance record.",
          },
          {
            icon: Video,
            title: "School recording archive",
            text: "Classes can keep a meeting link, a final recording link, and a clear post-class history.",
          },
          {
            icon: MonitorUp,
            title: "Teacher presentation mode",
            text: "Screen share, hand-raise, and chat controls give the room a classroom feel instead of a generic call.",
          },
          {
            icon: CheckCircle2,
            title: "Parent-friendly visibility",
            text: "Parents can see the schedule and recordings without taking over the live teaching experience.",
          },
        ].map((item) => (
          <Card key={item.title} className="bg-white/85 backdrop-blur-sm">
            <CardContent className="p-6">
              <div className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${theme.gradient} text-white shadow-[0_14px_30px_rgba(79,70,229,0.18)]`}>
                <item.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-slate-900">{item.title}</h3>
              <p className="mt-2 text-sm leading-7 text-slate-600">{item.text}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
