import React, { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Clock3, PlayCircle, Radio, Video } from "lucide-react";
import { Link } from "react-router-dom";
import { entities } from "@/api";
import { useAuth } from "@/lib/AuthContext";
import { buildParentChildSnapshot, normalizeRole, useAcademicEntities } from "@/lib/portalData";
import { getVisibleNotifications } from "@/lib/communication";
import { joinLiveClass } from "@/lib/liveClassActions";
import { buildVirtualClassroomUrl } from "@/lib/liveClasses";
import {
  filterLiveClassesForRole,
  findClassAttendanceEntry,
  formatLiveClassDateTime,
  getLiveClassCountdownLabel,
  getLiveClassRuntimeStatus,
  getUpcomingLiveClass,
  hasRecording,
  isJoinWindowOpen,
  sortLiveClassesByStart,
} from "@/lib/liveClasses";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

function getStatusBadgeClass(status) {
  if (status === "live") return "bg-red-100 text-red-700";
  if (status === "completed") return "bg-slate-100 text-slate-700";
  if (status === "ended") return "bg-amber-100 text-amber-700";
  return "bg-blue-100 text-blue-700";
}

function getAttendanceBadgeClass(status) {
  if (status === "present") return "bg-emerald-100 text-emerald-700";
  if (status === "late") return "bg-amber-100 text-amber-700";
  if (status === "absent") return "bg-red-100 text-red-700";
  return "bg-slate-100 text-slate-700";
}

const ROLE_COPY = {
  student: {
    title: "Live Classes",
    description: "See upcoming online classes, open the virtual classroom, and revisit recordings from one clean schedule.",
    empty: "Your scheduled online classes will appear here once teachers create them.",
  },
  parent: {
    title: "Live Classes",
    description: "Follow your child's online class schedule and view completed recordings in a simple read-only view.",
    empty: "Classes will appear here after your child is linked to active enrollments.",
  },
  teacher: {
    title: "Live Classes",
    description: "Review the class schedule, enter active rooms, and keep post-class recordings easy to find.",
    empty: "Scheduled online classes will appear here after you create them.",
  },
  admin: {
    title: "Live Classes",
    description: "Monitor current online sessions and review the institution's upcoming live class schedule.",
    empty: "Scheduled online classes will appear here after staff create them.",
  },
};

export default function LiveClasses() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const role = normalizeRole(user?.role);
  const copy = ROLE_COPY[role] || ROLE_COPY.student;
  const academic = useAcademicEntities();
  const { subjects, enrollments } = academic;
  const child = role === "parent" ? buildParentChildSnapshot({ user, ...academic }) : null;
  const [now, setNow] = useState(() => new Date());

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
    refetchInterval: 30 * 1000,
    refetchIntervalInBackground: true,
  });

  const { data: classAttendance = [] } = useQuery({
    queryKey: ["class-attendance"],
    queryFn: () => entities.ClassAttendance.list("-created_date"),
    initialData: [],
    refetchInterval: 30 * 1000,
    refetchIntervalInBackground: true,
  });

  const { data: notifications = [] } = useQuery({
    queryKey: ["system-notifications"],
    queryFn: () => entities.SystemNotification.list("-created_date"),
    initialData: [],
    refetchInterval: 30 * 1000,
    refetchIntervalInBackground: true,
  });

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(new Date()), 30 * 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  const scopedLiveClasses = useMemo(() => {
    const filteredClasses = filterLiveClassesForRole({
      liveClasses,
      role,
      user,
      subjects,
      enrollments,
    });

    const visibleNotifications = getVisibleNotifications({ notifications, user, enrollments, subjects });
    const visibleLiveClassIds = new Set(
      visibleNotifications.map((notification) => String(notification.live_class_id || "").trim()).filter(Boolean)
    );

    const notificationDrivenClasses = liveClasses.filter((liveClass) => visibleLiveClassIds.has(String(liveClass.id || "").trim()));

    const uniqueClasses = new Map();
    [...filteredClasses, ...notificationDrivenClasses].forEach((liveClass) => {
      const key = String(liveClass.id || "").trim();
      if (!key || uniqueClasses.has(key)) return;
      uniqueClasses.set(key, liveClass);
    });

    return sortLiveClassesByStart([...uniqueClasses.values()]);
  }, [liveClasses, notifications, role, user, subjects, enrollments]);

  const nextClass = useMemo(() => getUpcomingLiveClass(scopedLiveClasses, now), [scopedLiveClasses, now]);

  const joinMutation = useMutation({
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
    },
  });

  const stats = {
    total: scopedLiveClasses.length,
    live: scopedLiveClasses.filter((liveClass) => getLiveClassRuntimeStatus(liveClass, now) === "live").length,
    upcoming: scopedLiveClasses.filter((liveClass) => getLiveClassRuntimeStatus(liveClass, now) === "scheduled").length,
    recordings: scopedLiveClasses.filter((liveClass) => hasRecording(liveClass)).length,
  };

  const statCards = [
    { label: "Total", value: stats.total },
    { label: "Live now", value: stats.live },
    { label: "Upcoming", value: stats.upcoming },
    { label: "Recordings", value: stats.recordings },
  ];

  return (
    <div className="space-y-6">
      <section className="rounded-[2rem] border border-slate-200 bg-white/90 p-5 shadow-sm backdrop-blur-sm sm:p-6 lg:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <h1 className="text-3xl font-bold text-blue-700">Live Classes</h1>
            <p className="mt-1 text-slate-600">{copy.description}</p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {statCards.map((item) => (
              <div key={item.label} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-center">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">{item.label}</p>
                <p className="mt-2 text-2xl font-bold text-slate-900">{item.value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {nextClass ? (
        <Alert className="border-red-200 bg-red-50">
          <Radio className="h-4 w-4 text-red-600" />
          <AlertTitle>{getLiveClassCountdownLabel(nextClass, now)}</AlertTitle>
          <AlertDescription>
            {nextClass.subject_name || "Class"} - {nextClass.topic || "Online session"} at {formatLiveClassDateTime(nextClass)}.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:gap-5">
        {scopedLiveClasses.length > 0 ? (
          scopedLiveClasses.map((liveClass) => {
            const runtimeStatus = getLiveClassRuntimeStatus(liveClass, now);
            const attendanceEntry = findClassAttendanceEntry(classAttendance, liveClass.id, activeStudent);
            const canJoin =
              role === "student" &&
              Boolean(String(liveClass.meeting_link || "").trim()) &&
              isJoinWindowOpen(liveClass, now) &&
              runtimeStatus !== "completed";

            return (
              <Card key={liveClass.id} className="border-slate-200 bg-white/90 shadow-sm backdrop-blur-sm">
                <CardContent className="p-5 sm:p-6">
                  <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className={getStatusBadgeClass(runtimeStatus)}>{runtimeStatus}</Badge>
                        {attendanceEntry ? (
                          <Badge className={getAttendanceBadgeClass(String(attendanceEntry.status || "").toLowerCase())}>
                            {String(attendanceEntry.status || "").toLowerCase()}
                          </Badge>
                        ) : null}
                        {hasRecording(liveClass) ? <Badge className="bg-emerald-100 text-emerald-700">recording</Badge> : null}
                      </div>

                      <h2 className="mt-4 text-2xl font-bold text-slate-950">{liveClass.topic || liveClass.subject_name || "Online Class"}</h2>
                      <p className="mt-2 text-sm text-slate-600">{liveClass.subject_name || "Subject"}</p>

                      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                          <div className="flex items-center gap-2 text-slate-500">
                            <CalendarDays className="h-4 w-4" />
                            <span className="text-sm font-medium">Schedule</span>
                          </div>
                          <p className="mt-2 text-sm leading-6 text-slate-700">{formatLiveClassDateTime(liveClass)}</p>
                        </div>
                        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                          <div className="flex items-center gap-2 text-slate-500">
                            <Clock3 className="h-4 w-4" />
                            <span className="text-sm font-medium">Status</span>
                          </div>
                          <p className="mt-2 text-sm leading-6 text-slate-700">{getLiveClassCountdownLabel(liveClass, now)}</p>
                        </div>
                        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:col-span-2 xl:col-span-1">
                          <div className="flex items-center gap-2 text-slate-500">
                            <Video className="h-4 w-4" />
                            <span className="text-sm font-medium">Room</span>
                          </div>
                          <p className="mt-2 text-sm leading-6 text-slate-700">{String(liveClass.meeting_link || "").trim() ? "Link ready" : "Waiting for link"}</p>
                        </div>
                      </div>

                      {liveClass.notes ? (
                        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-7 text-slate-600">
                          {liveClass.notes}
                        </div>
                      ) : null}
                    </div>

                    <div className="flex w-full flex-col gap-3 lg:w-[15rem]">
                      <Button asChild className="w-full">
                        <Link to={buildVirtualClassroomUrl(liveClass)}>
                          <Video className="mr-2 h-4 w-4" />
                          Open Classroom
                        </Link>
                      </Button>

                      {canJoin ? (
                        <Button onClick={() => joinMutation.mutate(liveClass)} disabled={joinMutation.isPending} variant="outline" className="w-full">
                          <PlayCircle className="mr-2 h-4 w-4" />
                          Quick Join
                        </Button>
                      ) : null}

                      {hasRecording(liveClass) ? (
                        <Button asChild variant="outline" className="w-full">
                          <a href={liveClass.recording_url} target="_blank" rel="noreferrer">
                            <Video className="mr-2 h-4 w-4" />
                            Watch Recording
                          </a>
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        ) : (
          <Card className="border-dashed border-slate-300 bg-white/85 p-8 text-center sm:p-12">
            <CardTitle className="mb-3 text-2xl text-slate-900">No live classes yet</CardTitle>
            <p className="mx-auto max-w-2xl text-sm leading-7 text-slate-600">{copy.empty}</p>
          </Card>
        )}
      </div>
    </div>
  );
}



