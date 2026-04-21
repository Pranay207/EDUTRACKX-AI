import React, { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "react-router-dom";
import {
  BellRing,
  BookOpen,
  Brain,
  Calendar,
  ClipboardList,
  CreditCard,
  FileText,
  Flame,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Medal,
  Menu,
  MessageSquareShare,
  School,
  ShieldCheck,
  Settings2,
  Timer,
  Trophy,
  User,
  Users,
  Video,
  X,
} from "lucide-react";
import { createPageUrl } from "@/utils";
import { entities } from "@/api";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/lib/AuthContext";
import { getVisibleNotifications, readNotificationReads } from "@/lib/communication";
import { listFeeInvoices } from "@/lib/fees";
import {
  getAssignmentReminderCandidates,
  getFeeReminderCandidates,
  getLiveClassAutomationTargets,
  runSchoolAutomationSuite,
} from "@/lib/automation";
import PwaControls from "@/components/pwa/PwaControls";

const studentNavItems = [
  { title: "Dashboard", url: createPageUrl("Dashboard"), icon: LayoutDashboard },
  { title: "Subjects & Marks", url: createPageUrl("Subjects"), icon: BookOpen },
  { title: "Enrollments", url: createPageUrl("Enrollments"), icon: GraduationCap },
  { title: "Fees", url: createPageUrl("Fees"), icon: CreditCard },
  { title: "Gradebook", url: createPageUrl("Gradebook"), icon: Trophy },
  { title: "Progress Reports", url: createPageUrl("ProgressReports"), icon: FileText },
  { title: "Documents", url: createPageUrl("Documents"), icon: ShieldCheck },
  { title: "AI Auto-Grader", url: createPageUrl("AIGrader"), icon: Brain },
  { title: "Achievements", url: createPageUrl("Achievements"), icon: Medal },
  { title: "Assignments", url: createPageUrl("Assignments"), icon: ClipboardList },
  { title: "Attendance", url: createPageUrl("Attendance"), icon: Calendar },
  { title: "Virtual Classroom", url: createPageUrl("VirtualClassroom"), icon: Video },
  { title: "Live Classes", url: createPageUrl("LiveClasses"), icon: Video },
  { title: "Timetable", url: createPageUrl("Timetable"), icon: Calendar },
  { title: "Study Planner", url: createPageUrl("StudyPlanner"), icon: Timer },
  { title: "Study Materials", url: createPageUrl("StudyMaterials"), icon: GraduationCap },
  { title: "AI Assistant", url: createPageUrl("AIAssistant"), icon: Brain },
  { title: "Notifications", url: createPageUrl("Notifications"), icon: BellRing },
  { title: "Profile", url: createPageUrl("Profile"), icon: User },
];

const teacherNavItems = [
  { title: "Dashboard", url: createPageUrl("TeacherDashboard"), icon: LayoutDashboard },
  { title: "My Students", url: createPageUrl("TeacherStudents"), icon: Users },
  { title: "Marks", url: createPageUrl("TeacherMarks"), icon: Trophy },
  { title: "Attendance", url: createPageUrl("TeacherAttendance"), icon: Calendar },
  { title: "Schedule Class", url: createPageUrl("ScheduleClass"), icon: Video },
  { title: "Virtual Classroom", url: createPageUrl("VirtualClassroom"), icon: Video },
  { title: "Live Sessions", url: createPageUrl("LiveSessions"), icon: Video },
  { title: "Timetable", url: createPageUrl("Timetable"), icon: Calendar },
  { title: "Assignments", url: createPageUrl("TeacherAssignments"), icon: ClipboardList },
  { title: "Messages", url: createPageUrl("Messages"), icon: MessageSquareShare },
  { title: "Notifications", url: createPageUrl("Notifications"), icon: BellRing },
  { title: "Integrations", url: createPageUrl("IntegrationCenter"), icon: Settings2 },
  { title: "Profile", url: createPageUrl("Profile"), icon: User },
];

const parentNavItems = [
  { title: "My Child", url: createPageUrl("ParentDashboard"), icon: School },
  { title: "Grades", url: createPageUrl("ParentGrades"), icon: Trophy },
  { title: "Documents", url: createPageUrl("Documents"), icon: ShieldCheck },
  { title: "Attendance", url: createPageUrl("ParentAttendance"), icon: Calendar },
  { title: "Virtual Classroom", url: createPageUrl("VirtualClassroom"), icon: Video },
  { title: "Live Classes", url: createPageUrl("LiveClasses"), icon: Video },
  { title: "Fees", url: createPageUrl("Fees"), icon: CreditCard },
  { title: "Timetable", url: createPageUrl("Timetable"), icon: Calendar },
  { title: "Alerts", url: createPageUrl("ParentAlerts"), icon: BellRing },
  { title: "Messages", url: createPageUrl("Messages"), icon: MessageSquareShare },
  { title: "Notifications", url: createPageUrl("Notifications"), icon: BellRing },
  { title: "Profile", url: createPageUrl("Profile"), icon: User },
];

const adminNavItems = [
  { title: "Admin Dashboard", url: createPageUrl("Dashboard"), icon: LayoutDashboard },
  { title: "Teacher Overview", url: createPageUrl("TeacherDashboard"), icon: Users },
  { title: "Attendance Edit", url: createPageUrl("TeacherAttendance"), icon: Calendar },
  { title: "Schedule Class", url: createPageUrl("ScheduleClass"), icon: Video },
  { title: "Virtual Classroom", url: createPageUrl("VirtualClassroom"), icon: Video },
  { title: "Live Sessions", url: createPageUrl("LiveSessions"), icon: Video },
  { title: "Timetable", url: createPageUrl("Timetable"), icon: Calendar },
  { title: "Fees", url: createPageUrl("Fees"), icon: CreditCard },
  { title: "Documents", url: createPageUrl("Documents"), icon: ShieldCheck },
  { title: "Marks", url: createPageUrl("TeacherMarks"), icon: Trophy },
  { title: "Assignments", url: createPageUrl("TeacherAssignments"), icon: ClipboardList },
  { title: "Messages", url: createPageUrl("Messages"), icon: MessageSquareShare },
  { title: "Notifications", url: createPageUrl("Notifications"), icon: BellRing },
  { title: "Integrations", url: createPageUrl("IntegrationCenter"), icon: Settings2 },
  { title: "Profile", url: createPageUrl("Profile"), icon: User },
];

export default function Layout({ children, currentPageName }) {
  const location = useLocation();
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [workflowNow, setWorkflowNow] = useState(() => new Date());
  const workflowRunRef = useRef("");
  const workflowInFlightRef = useRef(false);

  const role = user?.role || "student";
  const roleLabel = role === "student" ? "user" : role;
  const { data: notifications = [] } = useQuery({
    queryKey: ["system-notifications"],
    queryFn: () => entities.SystemNotification.list("-created_date"),
    initialData: [],
    enabled: Boolean(user),
  });
  const { data: enrollments = [] } = useQuery({
    queryKey: ["enrollments"],
    queryFn: () => entities.Enrollment.list(),
    initialData: [],
    enabled: Boolean(user),
  });
  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects"],
    queryFn: () => entities.Subject.list(),
    initialData: [],
    enabled: Boolean(user),
  });
  const { data: liveClasses = [] } = useQuery({
    queryKey: ["live-classes"],
    queryFn: () => entities.LiveClass.list("-created_date"),
    initialData: [],
    enabled: Boolean(user) && (role === "teacher" || role === "admin"),
  });
  const { data: classAttendance = [] } = useQuery({
    queryKey: ["class-attendance"],
    queryFn: () => entities.ClassAttendance.list("-created_date"),
    initialData: [],
    enabled: Boolean(user) && (role === "teacher" || role === "admin"),
  });
  const { data: assignments = [] } = useQuery({
    queryKey: ["assignments"],
    queryFn: () => entities.Assignment.list("-due_date"),
    initialData: [],
    enabled: Boolean(user) && (role === "teacher" || role === "admin"),
  });
  const { data: deliveryLogs = [] } = useQuery({
    queryKey: ["notification-delivery-log"],
    queryFn: () => entities.NotificationDeliveryLog.list("-created_date"),
    initialData: [],
    enabled: Boolean(user) && (role === "teacher" || role === "admin"),
  });
  const { data: feeInvoices = [] } = useQuery({
    queryKey: ["fee-invoices"],
    queryFn: listFeeInvoices,
    initialData: [],
    enabled: Boolean(user) && role === "admin",
  });
  const visibleNotifications = getVisibleNotifications({ notifications, user, enrollments, subjects });
  const unreadCount = visibleNotifications.filter((notification) => !readNotificationReads(user?.email).includes(notification.id)).length;
  const navItems =
    role === "teacher"
      ? teacherNavItems
      : role === "parent"
        ? parentNavItems
        : role === "admin"
          ? adminNavItems
          : studentNavItems;

  const automationSnapshot = useMemo(() => {
    const canSyncWorkflow = Boolean(user) && (role === "teacher" || role === "admin");
    if (!canSyncWorkflow) {
      return {
        hasWork: false,
        signature: "",
      };
    }

    const liveClassTargets = getLiveClassAutomationTargets({
      liveClasses,
      now: workflowNow,
    });
    const assignmentTargets = getAssignmentReminderCandidates({
      assignments,
      type: "all",
      now: workflowNow,
    });
    const feeTargets =
      role === "admin"
        ? getFeeReminderCandidates({
            invoices: feeInvoices,
            now: workflowNow,
          })
        : [];

    const attendanceSignature = classAttendance
      .map((entry) =>
        [
          entry.id,
          entry.class_id,
          entry.student_id || entry.student_email,
          String(entry.status || "").toLowerCase(),
          entry.joined_at || "",
        ].join(":")
      )
      .join("|");
    const enrollmentSignature = enrollments
      .map((enrollment) =>
        [
          enrollment.id,
          enrollment.subject_id,
          enrollment.student_id || enrollment.student_email,
          String(enrollment.status || "").toLowerCase(),
        ].join(":")
      )
      .join("|");

    const liveClassSignature = [
      ...liveClassTargets.reminderTargets.map((liveClass) => `reminder:${String(liveClass.id || "")}`),
      ...liveClassTargets.endedClasses.map((liveClass) => `ended:${String(liveClass.id || "")}`),
    ].join(",");
    const assignmentSignature = assignmentTargets
      .map((assignment) => `${String(assignment.id || "")}:${String(assignment.reminder_kind || "")}`)
      .join(",");
    const feeSignature = feeTargets.map((invoice) => String(invoice.id || "")).join(",");

    return {
      hasWork:
        liveClassTargets.reminderTargets.length > 0 ||
        liveClassTargets.endedClasses.length > 0 ||
        assignmentTargets.length > 0 ||
        feeTargets.length > 0,
      signature: [liveClassSignature, assignmentSignature, feeSignature, attendanceSignature, enrollmentSignature, workflowNow.getTime()].join("|"),
    };
  }, [assignments, classAttendance, enrollments, feeInvoices, liveClasses, role, user, workflowNow]);

  useEffect(() => {
    if (!user || (role !== "teacher" && role !== "admin")) {
      return undefined;
    }

    const tick = () => setWorkflowNow(new Date());
    const intervalId = window.setInterval(tick, 60 * 1000);
    window.addEventListener("focus", tick);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", tick);
    };
  }, [role, user]);

  useEffect(() => {
    if (!automationSnapshot.signature) {
      workflowRunRef.current = "";
      return undefined;
    }

    if (workflowInFlightRef.current) {
      return undefined;
    }

    if (workflowRunRef.current === automationSnapshot.signature) {
      return undefined;
    }

    workflowRunRef.current = automationSnapshot.signature;
    workflowInFlightRef.current = true;
    let cancelled = false;

    const syncWorkflow = async () => {
      try {
        if (!automationSnapshot.hasWork) {
          return;
        }

        const result = await runSchoolAutomationSuite({
          liveClasses,
          assignments,
          invoices: feeInvoices,
          enrollments,
          classAttendance,
          deliveryLogs,
          createdBy: user?.email || "",
          now: workflowNow,
          runFees: role === "admin",
        });

        if (!cancelled && result.totals.actions > 0) {
          queryClient.invalidateQueries({ queryKey: ["live-classes"] });
          queryClient.invalidateQueries({ queryKey: ["class-attendance"] });
          queryClient.invalidateQueries({ queryKey: ["attendance"] });
          queryClient.invalidateQueries({ queryKey: ["system-notifications"] });
          queryClient.invalidateQueries({ queryKey: ["parent-communication-log"] });
          queryClient.invalidateQueries({ queryKey: ["study-materials"] });
          queryClient.invalidateQueries({ queryKey: ["notification-delivery-log"] });
          queryClient.invalidateQueries({ queryKey: ["fee-invoices"] });
        }
      } catch (error) {
        console.warn("Automation sweep failed", error);
      } finally {
        workflowInFlightRef.current = false;
      }
    };

    syncWorkflow();

    return () => {
      cancelled = true;
    };
  }, [assignments, classAttendance, deliveryLogs, feeInvoices, liveClasses, queryClient, role, user, workflowNow, automationSnapshot.hasWork, automationSnapshot.signature]);

  if (
    currentPageName === "Welcome" ||
    currentPageName === "Home" ||
    currentPageName === "Login" ||
    currentPageName === "StudentLogin" ||
    currentPageName === "TeacherLogin" ||
    currentPageName === "ParentLogin" ||
    currentPageName === "AdminLogin"
  ) return <>{children}</>;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      <div className="fixed left-0 right-0 top-0 z-50 border-b border-slate-200 bg-white/80 backdrop-blur-lg lg:hidden">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 shadow-lg">
              <GraduationCap className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-slate-900">EduTrackX</h1>
              <p className="text-xs text-slate-500 capitalize">{role} portal</p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={() => setMobileMenuOpen((current) => !current)}>
            {mobileMenuOpen ? <X /> : <Menu />}
          </Button>
        </div>
      </div>

      <aside
        className={`fixed left-0 top-0 z-40 h-full w-72 border-r border-slate-200 bg-white/80 backdrop-blur-xl transition-transform duration-300 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0`}
      >
        <div className="border-b border-slate-200 p-6">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 shadow-lg">
              <GraduationCap className="h-7 w-7 text-white" />
            </div>
            <div>
              <h1 className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-xl font-bold text-transparent">
                EduTrackX
              </h1>
              <p className="text-xs capitalize text-slate-500">{role} portal</p>
            </div>
          </div>

          {user ? (
            <div className="mt-4 flex gap-2">
              <Badge variant="secondary" className="border-0 bg-orange-100 text-orange-700">
                <Flame className="mr-1 h-3 w-3" />
                {roleLabel}
              </Badge>
              {role === "student" ? (
                <Badge variant="secondary" className="border-0 bg-green-100 text-green-700">
                  <Trophy className="mr-1 h-3 w-3" />
                  {Math.floor(user.total_study_hours || 0)} hrs
                </Badge>
              ) : null}
            </div>
          ) : null}

          <PwaControls />
        </div>

        <nav className="flex-1 overflow-y-auto p-4">
          <div className="space-y-1">
            {navItems.map((item) => {
              const isActive = location.pathname === item.url;
              return (
                <Link
                  key={item.title}
                  to={item.url}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 ${
                    isActive
                      ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/30"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <item.icon className="h-5 w-5" />
                  <span className="font-medium">{item.title}</span>
                  {item.title === "Notifications" && unreadCount > 0 ? (
                    <Badge className={`ml-auto ${isActive ? "bg-white/20 text-white" : "bg-red-100 text-red-700"}`}>{unreadCount}</Badge>
                  ) : null}
                </Link>
              );
            })}
          </div>
        </nav>

        <div className="border-t border-slate-200 p-4">
          {user ? (
            <div className="mb-3 flex items-center gap-3">
              <Avatar className="h-10 w-10 bg-gradient-to-br from-blue-600 to-indigo-600">
                <AvatarFallback className="bg-gradient-to-br from-blue-600 to-indigo-600 font-semibold text-white">
                  {user.full_name?.charAt(0) || "U"}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900">{user.full_name}</p>
                <p className="truncate text-xs text-slate-500">{user.email}</p>
              </div>
            </div>
          ) : null}
          <Button
            variant="outline"
            className="w-full justify-start border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
            onClick={() => logout()}
          >
            <LogOut className="mr-2 h-4 w-4" />
            Logout
          </Button>
        </div>
      </aside>

      <main className="min-h-screen pt-20 lg:ml-72 lg:pt-0">
        <div className="p-6 lg:p-8">
          <div className="mb-4 flex justify-end">
            <Button
              variant="outline"
              className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
              onClick={() => logout()}
            >
              <LogOut className="mr-2 h-4 w-4" />
              Logout
            </Button>
          </div>
          {children}
        </div>
      </main>

      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-30 bg-black/20 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      ) : null}
    </div>
  );
}
