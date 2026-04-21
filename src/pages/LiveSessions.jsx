import React, { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock3, PlayCircle, Users, Video } from "lucide-react";
import { entities } from "@/api";
import { useAuth } from "@/lib/AuthContext";
import { filterTeacherSubjects, normalizeRole, useAcademicEntities } from "@/lib/portalData";
import { ensureLiveClassStarted, finalizeLiveClass } from "@/lib/liveClassActions";
import {
  filterLiveClassesForRole,
  formatLiveClassDateTime,
  getEnrolledStudentsForLiveClass,
  getLiveClassRuntimeStatus,
  sortLiveClassesByStart,
  summarizeLiveClass,
} from "@/lib/liveClasses";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

function getStatusBadgeClass(status) {
  if (status === "live") return "bg-red-100 text-red-700";
  if (status === "completed") return "bg-slate-100 text-slate-700";
  if (status === "ended") return "bg-amber-100 text-amber-700";
  return "bg-blue-100 text-blue-700";
}

export default function LiveSessions() {
  const { user } = useAuth();
  const role = normalizeRole(user?.role);
  const queryClient = useQueryClient();
  const { subjects, enrollments } = useAcademicEntities();
  const [recordingDrafts, setRecordingDrafts] = useState({});
  const [now, setNow] = useState(() => new Date());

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

  const teacherSubjects = role === "admin" ? subjects : filterTeacherSubjects(subjects, user);
  const scopedLiveClasses = useMemo(
    () =>
      sortLiveClassesByStart(
        filterLiveClassesForRole({
          liveClasses,
          role,
          user,
          subjects: teacherSubjects,
          enrollments,
        })
      ),
    [liveClasses, role, user, teacherSubjects, enrollments]
  );

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(new Date()), 30 * 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  const startMutation = useMutation({
    mutationFn: (liveClass) => ensureLiveClassStarted(liveClass, user?.email || ""),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["live-classes"] }),
  });

  const finalizeMutation = useMutation({
    mutationFn: (liveClass) =>
      finalizeLiveClass({
        liveClass,
        enrollments,
        classAttendance,
        createdBy: user?.email || "",
        recordingUrl: String(recordingDrafts[liveClass.id] || liveClass.recording_url || "").trim(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["live-classes"] });
      queryClient.invalidateQueries({ queryKey: ["class-attendance"] });
      queryClient.invalidateQueries({ queryKey: ["attendance"] });
      queryClient.invalidateQueries({ queryKey: ["system-notifications"] });
      queryClient.invalidateQueries({ queryKey: ["parent-communication-log"] });
      queryClient.invalidateQueries({ queryKey: ["study-materials"] });
    },
  });

  const stats = {
    scheduled: scopedLiveClasses.filter((liveClass) => getLiveClassRuntimeStatus(liveClass, now) === "scheduled").length,
    live: scopedLiveClasses.filter((liveClass) => getLiveClassRuntimeStatus(liveClass, now) === "live").length,
    completed: scopedLiveClasses.filter((liveClass) => getLiveClassRuntimeStatus(liveClass, now) === "completed").length,
  };

  if (role !== "teacher" && role !== "admin") {
    return (
      <Card className="border-dashed border-slate-300 bg-white/80 p-12 text-center">
        <CardTitle className="mb-3 text-2xl">Live Sessions</CardTitle>
        <p className="text-slate-600">Only teachers and admins can manage live online sessions.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="bg-gradient-to-r from-red-600 to-indigo-600 bg-clip-text text-3xl font-bold text-transparent">
          Live Sessions
        </h1>
        <p className="mt-1 text-slate-600">
          Start classes, monitor joins in real time, end sessions, and save recordings back into the student flow.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardContent className="p-6">
            <p className="text-sm text-slate-500">Scheduled</p>
            <p className="mt-1 text-3xl font-bold text-slate-900">{stats.scheduled}</p>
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
            <p className="text-sm text-slate-500">Completed</p>
            <p className="mt-1 text-3xl font-bold text-slate-900">{stats.completed}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4">
        {scopedLiveClasses.length > 0 ? (
          scopedLiveClasses.map((liveClass) => {
            const runtimeStatus = getLiveClassRuntimeStatus(liveClass, now);
            const roster = getEnrolledStudentsForLiveClass(liveClass, enrollments);
            const summary = summarizeLiveClass({ liveClass, enrollments, classAttendance });
            const scopedEntries = classAttendance.filter((entry) => String(entry.class_id) === String(liveClass.id));
            const joinedNames = scopedEntries
              .filter((entry) => entry.joined_at)
              .map((entry) => entry.student_name || entry.student_email)
              .filter(Boolean);
            const notJoinedNames = roster
              .filter(
                (student) =>
                  !scopedEntries.some(
                    (entry) =>
                      String(entry.student_email || "").toLowerCase() === String(student.email || "").toLowerCase() ||
                      String(entry.student_id || "") === String(student.key || "")
                  )
              )
              .map((student) => student.name)
              .slice(0, 6);

            return (
              <Card key={liveClass.id} className="bg-white/85 backdrop-blur-sm">
                <CardHeader className="space-y-3">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <CardTitle className="text-xl text-slate-900">{liveClass.topic || liveClass.subject_name || "Live class"}</CardTitle>
                      <p className="mt-2 text-slate-600">{liveClass.subject_name || "Subject"}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Badge className={getStatusBadgeClass(runtimeStatus)}>{runtimeStatus}</Badge>
                        <Badge className="bg-slate-100 text-slate-700">{formatLiveClassDateTime(liveClass)}</Badge>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {runtimeStatus !== "live" && runtimeStatus !== "completed" ? (
                        <Button onClick={() => startMutation.mutate(liveClass)} disabled={startMutation.isPending}>
                          <PlayCircle className="mr-2 h-4 w-4" />
                          Start Class
                        </Button>
                      ) : null}
                      {String(liveClass.meeting_link || "").trim() ? (
                        <Button asChild variant="outline">
                          <a href={liveClass.meeting_link} target="_blank" rel="noreferrer">
                            <Video className="mr-2 h-4 w-4" />
                            Open Meeting
                          </a>
                        </Button>
                      ) : null}
                      {runtimeStatus !== "completed" ? (
                        <Button variant="secondary" onClick={() => finalizeMutation.mutate(liveClass)} disabled={finalizeMutation.isPending}>
                          <CheckCircle2 className="mr-2 h-4 w-4" />
                          End Class
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-4">
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <p className="text-sm text-slate-500">Joined</p>
                      <p className="mt-1 text-2xl font-bold text-slate-900">{summary.joined}/{summary.total}</p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <p className="text-sm text-slate-500">Present</p>
                      <p className="mt-1 text-2xl font-bold text-slate-900">{summary.present}</p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <p className="text-sm text-slate-500">Late</p>
                      <p className="mt-1 text-2xl font-bold text-slate-900">{summary.late}</p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <p className="text-sm text-slate-500">Absent</p>
                      <p className="mt-1 text-2xl font-bold text-slate-900">{summary.absent}</p>
                    </div>
                  </div>

                  <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
                    <div className="rounded-2xl border border-slate-200 p-4">
                      <p className="mb-3 flex items-center gap-2 font-semibold text-slate-900">
                        <Users className="h-4 w-4 text-emerald-600" />
                        Joined students
                      </p>
                      {joinedNames.length > 0 ? (
                        <p className="text-sm text-slate-600">{joinedNames.join(", ")}</p>
                      ) : (
                        <p className="text-sm text-slate-500">No one has joined yet.</p>
                      )}
                    </div>
                    <div className="rounded-2xl border border-slate-200 p-4">
                      <p className="mb-3 flex items-center gap-2 font-semibold text-slate-900">
                        <Clock3 className="h-4 w-4 text-amber-600" />
                        Not joined yet
                      </p>
                      {notJoinedNames.length > 0 ? (
                        <p className="text-sm text-slate-600">{notJoinedNames.join(", ")}</p>
                      ) : (
                        <p className="text-sm text-slate-500">Everyone in the roster has an attendance outcome.</p>
                      )}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 p-4">
                    <p className="mb-2 font-semibold text-slate-900">Recording Link</p>
                    <div className="flex flex-col gap-3 md:flex-row">
                      <Input
                        value={recordingDrafts[liveClass.id] ?? liveClass.recording_url ?? ""}
                        onChange={(event) =>
                          setRecordingDrafts((current) => ({
                            ...current,
                            [liveClass.id]: event.target.value,
                          }))
                        }
                        placeholder="Paste recording link after class"
                      />
                      <Button
                        variant="outline"
                        onClick={() => finalizeMutation.mutate(liveClass)}
                        disabled={finalizeMutation.isPending}
                      >
                        Save Recording
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        ) : (
          <Card className="border-dashed border-slate-300 bg-white/80 p-12 text-center">
            <CardTitle className="mb-3 text-2xl">No live sessions yet</CardTitle>
            <p className="text-slate-600">Scheduled online classes will appear here once a teacher creates them.</p>
          </Card>
        )}
      </div>
    </div>
  );
}
