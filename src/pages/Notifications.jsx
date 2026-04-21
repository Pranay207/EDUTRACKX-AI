import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BellRing, CheckCheck, Mail, MessageSquareShare, Smartphone, Video } from "lucide-react";
import { Link } from "react-router-dom";
import { entities } from "@/api";
import { useAuth } from "@/lib/AuthContext";
import { useAcademicEntities } from "@/lib/portalData";
import {
  getVisibleNotifications,
  markNotificationRead,
  readNotificationReads,
} from "@/lib/communication";
import { buildVirtualClassroomUrl, findLiveClassById, getLiveClassRuntimeStatus } from "@/lib/liveClasses";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

function getChannelIcon(channel) {
  if (channel === "whatsapp") return MessageSquareShare;
  if (channel === "email") return Mail;
  if (channel === "sms") return Smartphone;
  return BellRing;
}

export default function Notifications() {
  const { user } = useAuth();
  const { subjects, enrollments } = useAcademicEntities();
  const [refreshKey, setRefreshKey] = useState(0);

  const { data: notifications = [] } = useQuery({
    queryKey: ["system-notifications"],
    queryFn: () => entities.SystemNotification.list("-created_date"),
    initialData: [],
    refetchInterval: 30 * 1000,
    refetchIntervalInBackground: true,
  });

  const { data: liveClasses = [] } = useQuery({
    queryKey: ["live-classes"],
    queryFn: () => entities.LiveClass.list("-created_date"),
    initialData: [],
    refetchInterval: 30 * 1000,
    refetchIntervalInBackground: true,
  });

  const visibleNotifications = useMemo(
    () => getVisibleNotifications({ notifications, user, enrollments, subjects }),
    [enrollments, notifications, subjects, user]
  );

  const readIds = useMemo(() => readNotificationReads(user?.email), [refreshKey, user?.email]);
  const unreadNotifications = visibleNotifications.filter((notification) => !readIds.includes(notification.id));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Notifications</h1>
          <p className="mt-1 text-slate-600">Attendance alerts, assignment reminders, exam notices, and school communication appear here.</p>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            visibleNotifications.forEach((notification) => markNotificationRead(user?.email, notification.id));
            setRefreshKey((value) => value + 1);
          }}
          disabled={visibleNotifications.length === 0}
        >
          <CheckCheck className="mr-2 h-4 w-4" />
          Mark All Read
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-white/80">
          <CardContent className="p-6">
            <p className="text-sm text-slate-500">Unread</p>
            <p className="mt-1 text-3xl font-bold text-slate-900">{unreadNotifications.length}</p>
          </CardContent>
        </Card>
        <Card className="bg-white/80">
          <CardContent className="p-6">
            <p className="text-sm text-slate-500">Total Visible</p>
            <p className="mt-1 text-3xl font-bold text-slate-900">{visibleNotifications.length}</p>
          </CardContent>
        </Card>
        <Card className="bg-white/80">
          <CardContent className="p-6">
            <p className="text-sm text-slate-500">Role</p>
            <p className="mt-1 text-3xl font-bold capitalize text-slate-900">{String(user?.role || "student").replace("user", "student")}</p>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-white/80 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>Inbox</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {visibleNotifications.length > 0 ? (
            visibleNotifications.map((notification) => {
              const isRead = readIds.includes(notification.id);
              const ChannelIcon = getChannelIcon(String(notification.channel || "in_app").toLowerCase());
              const liveClass = findLiveClassById(liveClasses, notification.live_class_id);
              const runtimeStatus = liveClass ? getLiveClassRuntimeStatus(liveClass, new Date()) : null;
              const canJoinLiveClass = Boolean(liveClass) && (runtimeStatus === "scheduled" || runtimeStatus === "live");

              return (
                <div
                  key={notification.id}
                  className={`rounded-2xl border p-4 transition-all ${isRead ? "border-slate-200 bg-slate-50" : "border-blue-200 bg-blue-50/60"}`}
                >
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div className="flex items-start gap-3">
                      <div className={`rounded-xl p-3 ${isRead ? "bg-white text-slate-500" : "bg-blue-100 text-blue-700"}`}>
                        <ChannelIcon className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-slate-900">{notification.title || "Notification"}</p>
                          <Badge className={isRead ? "bg-slate-200 text-slate-700" : "bg-blue-100 text-blue-700"}>
                            {isRead ? "Read" : "Unread"}
                          </Badge>
                          <Badge variant="outline" className="bg-white text-slate-600">
                            {notification.channel || "in_app"}
                          </Badge>
                        </div>
                        <p className="mt-2 text-sm leading-6 text-slate-600">{notification.message || notification.body}</p>
                        {liveClass ? (
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <Badge className="bg-indigo-100 text-indigo-700">Live Class</Badge>
                            <Badge className="bg-slate-100 text-slate-700">{runtimeStatus || "scheduled"}</Badge>
                            <p className="text-xs text-slate-400">
                              {liveClass.subject_name || "Class"} - {liveClass.topic || "Online session"}
                            </p>
                          </div>
                        ) : null}
                        {canJoinLiveClass ? (
                          <div className="mt-4 flex flex-wrap gap-3">
                            <Button asChild>
                              <Link
                                to={buildVirtualClassroomUrl(liveClass)}
                                onClick={() => {
                                  markNotificationRead(user?.email, notification.id);
                                  setRefreshKey((value) => value + 1);
                                }}
                              >
                                <Video className="mr-2 h-4 w-4" />
                                Join Class
                              </Link>
                            </Button>
                            {String(liveClass.meeting_link || "").trim() && runtimeStatus === "live" ? (
                              <Button asChild variant="outline">
                                <a href={liveClass.meeting_link} target="_blank" rel="noreferrer">
                                  <Video className="mr-2 h-4 w-4" />
                                  Quick Join
                                </a>
                              </Button>
                            ) : null}
                          </div>
                        ) : null}
                        <p className="mt-2 text-xs text-slate-400">
                          {new Date(notification.created_date || notification.updated_date || Date.now()).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    {!isRead ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          markNotificationRead(user?.email, notification.id);
                          setRefreshKey((value) => value + 1);
                        }}
                      >
                        Mark Read
                      </Button>
                    ) : null}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
              No notifications are visible for this account yet.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
