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

export default function LiveClasses() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const role = normalizeRole(user?.role);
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

  const scopedLiveClasses = useMemo(
    () => {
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

      const notificationDrivenClasses = liveClasses.filter((liveClass) =>
        visibleLiveClassIds.has(String(liveClass.id || "").trim())
      );

      const uniqueClasses = new Map();
      [...filteredClasses, ...notificationDrivenClasses].forEach((liveClass) => {
        const key = String(liveClass.id || "").trim();
        if (!key || uniqueClasses.has(key)) {
          return;
        }

        uniqueClasses.set(key, liveClass);
      });

      return sortLiveClassesByStart([...uniqueClasses.values()]);
    },
    [liveClasses, notifications, role, user, subjects, enrollments]
  );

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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="bg-gradient-to-r from-red-600 via-indigo-600 to-blue-600 bg-clip-text text-3xl font-bold text-transparent">
          Live Classes
        </h1>
        <p className="mt-1 text-slate-600">
          {role === "parent"
            ? "Read-only view of your child’s online classes, attendance, classroom entry, and recordings."
            : "Open the classroom hub, track attendance, and review recordings after class."}
        </p>
      </div>

      {nextClass ? (
        <Alert className="border-red-200 bg-red-50">
          <Radio className="h-4 w-4 text-red-600" />
          <AlertTitle>{getLiveClassCountdownLabel(nextClass, now)}</AlertTitle>
          <AlertDescription>
            {nextClass.subject_name || "Class"} - {nextClass.topic || "Online session"} at {formatLiveClassDateTime(nextClass)}.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardContent className="p-6">
            <p className="text-sm text-slate-500">Total Classes</p>
            <p className="mt-1 text-3xl font-bold text-slate-900">{stats.total}</p>
          </CardContent>
        </Card>
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardContent className="p-6">
            <p className="text-sm text-slate-500">Live Now</p>
            <p className="mt-1 text-3xl font-bold text-slate-900">{stats.live}</p>
          </CardContent>
        </Card>
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardContent className="p-6">
            <p className="text-sm text-slate-500">Upcoming</p>
            <p className="mt-1 text-3xl font-bold text-slate-900">{stats.upcoming}</p>
          </CardContent>
        </Card>
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardContent className="p-6">
            <p className="text-sm text-slate-500">Recordings</p>
            <p className="mt-1 text-3xl font-bold text-slate-900">{stats.recordings}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4">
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
              <Card key={liveClass.id} className="bg-white/85 backdrop-blur-sm">
                <CardHeader className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <CardTitle className="text-xl text-slate-900">{liveClass.topic || liveClass.subject_name || "Online Class"}</CardTitle>
                    <p className="mt-2 text-slate-600">{liveClass.subject_name || "Subject"}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Badge className={getStatusBadgeClass(runtimeStatus)}>{runtimeStatus}</Badge>
                      {attendanceEntry ? (
                        <Badge className={getAttendanceBadgeClass(String(attendanceEntry.status || "").toLowerCase())}>
                          {String(attendanceEntry.status || "").toLowerCase()}
                        </Badge>
                      ) : null}
                    </div>
                  </div>
                  <div className="space-y-2 text-sm text-slate-500">
                    <div className="flex items-center gap-2">
                      <CalendarDays className="h-4 w-4" />
                      <span>{formatLiveClassDateTime(liveClass)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock3 className="h-4 w-4" />
                      <span>{getLiveClassCountdownLabel(liveClass, now)}</span>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {liveClass.notes ? (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                      {liveClass.notes}
                    </div>
                  ) : null}

                  <div className="flex flex-wrap gap-3">
                    <Button asChild variant="outline">
                      <Link to={buildVirtualClassroomUrl(liveClass)}>
                        <Video className="mr-2 h-4 w-4" />
                        Join Class
                      </Link>
                    </Button>

                    {canJoin ? (
                      <Button onClick={() => joinMutation.mutate(liveClass)} disabled={joinMutation.isPending}>
                        <PlayCircle className="mr-2 h-4 w-4" />
                        Quick Join
                      </Button>
                    ) : null}

                    {hasRecording(liveClass) ? (
                      <Button asChild variant="outline">
                        <a href={liveClass.recording_url} target="_blank" rel="noreferrer">
                          <Video className="mr-2 h-4 w-4" />
                          Watch Recording
                        </a>
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })
        ) : (
          <Card className="border-dashed border-slate-300 bg-white/80 p-12 text-center">
            <CardTitle className="mb-3 text-2xl">No online classes yet</CardTitle>
            <p className="text-slate-600">
              Scheduled online classes will appear here with countdowns and join actions. If your teacher just created one,
              check Notifications or refresh the page in a moment.
            </p>
          </Card>
        )}
      </div>
    </div>
  );
}
