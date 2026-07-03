import React, { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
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
import PwaControls from "@/components/pwa/PwaControls";

const studentNavItems = [
  { title: "Dashboard", url: createPageUrl("Dashboard"), icon: LayoutDashboard },
  { title: "Subjects & Marks", url: createPageUrl("Subjects"), icon: BookOpen },
  { title: "Assignments", url: createPageUrl("Assignments"), icon: ClipboardList },
  { title: "Attendance", url: createPageUrl("Attendance"), icon: Calendar },
  { title: "Gradebook", url: createPageUrl("Gradebook"), icon: Trophy },
  { title: "Progress Reports", url: createPageUrl("ProgressReports"), icon: FileText },
  { title: "Enrollments", url: createPageUrl("Enrollments"), icon: GraduationCap },
  { title: "Study Planner", url: createPageUrl("StudyPlanner"), icon: Timer },
  { title: "Study Materials", url: createPageUrl("StudyMaterials"), icon: GraduationCap },
  { title: "AI Assistant", url: createPageUrl("AIAssistant"), icon: Brain },
  { title: "AI Auto-Grader", url: createPageUrl("AIGrader"), icon: Brain },
  { title: "Achievements", url: createPageUrl("Achievements"), icon: Medal },
  { title: "Live Classes", url: createPageUrl("LiveClasses"), icon: Video },
  { title: "Virtual Classroom", url: createPageUrl("VirtualClassroom"), icon: Video },
  { title: "Timetable", url: createPageUrl("Timetable"), icon: Calendar },
  { title: "Fees", url: createPageUrl("Fees"), icon: CreditCard },
  { title: "Documents", url: createPageUrl("Documents"), icon: ShieldCheck },
  { title: "Notifications", url: createPageUrl("Notifications"), icon: BellRing },
  { title: "Profile", url: createPageUrl("Profile"), icon: User },
];

const teacherNavItems = [
  { title: "Dashboard", url: createPageUrl("TeacherDashboard"), icon: LayoutDashboard },
  { title: "My Students", url: createPageUrl("TeacherStudents"), icon: Users },
  { title: "Attendance", url: createPageUrl("TeacherAttendance"), icon: Calendar },
  { title: "Marks", url: createPageUrl("TeacherMarks"), icon: Trophy },
  { title: "Assignments", url: createPageUrl("TeacherAssignments"), icon: ClipboardList },
  { title: "Schedule Class", url: createPageUrl("ScheduleClass"), icon: Video },
  { title: "Live Sessions", url: createPageUrl("LiveSessions"), icon: Video },
  { title: "Virtual Classroom", url: createPageUrl("VirtualClassroom"), icon: Video },
  { title: "Timetable", url: createPageUrl("Timetable"), icon: Calendar },
  { title: "Messages", url: createPageUrl("Messages"), icon: MessageSquareShare },
  { title: "Notifications", url: createPageUrl("Notifications"), icon: BellRing },
  { title: "Integrations", url: createPageUrl("IntegrationCenter"), icon: Settings2 },
  { title: "Profile", url: createPageUrl("Profile"), icon: User },
];

const parentNavItems = [
  { title: "My Child", url: createPageUrl("ParentDashboard"), icon: School },
  { title: "Grades", url: createPageUrl("ParentGrades"), icon: Trophy },
  { title: "Attendance", url: createPageUrl("ParentAttendance"), icon: Calendar },
  { title: "Alerts", url: createPageUrl("ParentAlerts"), icon: BellRing },
  { title: "Messages", url: createPageUrl("Messages"), icon: MessageSquareShare },
  { title: "Documents", url: createPageUrl("Documents"), icon: ShieldCheck },
  { title: "Live Classes", url: createPageUrl("LiveClasses"), icon: Video },
  { title: "Virtual Classroom", url: createPageUrl("VirtualClassroom"), icon: Video },
  { title: "Fees", url: createPageUrl("Fees"), icon: CreditCard },
  { title: "Timetable", url: createPageUrl("Timetable"), icon: Calendar },
  { title: "Notifications", url: createPageUrl("Notifications"), icon: BellRing },
  { title: "Profile", url: createPageUrl("Profile"), icon: User },
];

const adminNavItems = [
  { title: "Admin Dashboard", url: createPageUrl("Dashboard"), icon: LayoutDashboard },
  { title: "Teacher Overview", url: createPageUrl("TeacherDashboard"), icon: Users },
  { title: "Attendance Edit", url: createPageUrl("TeacherAttendance"), icon: Calendar },
  { title: "Marks", url: createPageUrl("TeacherMarks"), icon: Trophy },
  { title: "Assignments", url: createPageUrl("TeacherAssignments"), icon: ClipboardList },
  { title: "Schedule Class", url: createPageUrl("ScheduleClass"), icon: Video },
  { title: "Live Sessions", url: createPageUrl("LiveSessions"), icon: Video },
  { title: "Virtual Classroom", url: createPageUrl("VirtualClassroom"), icon: Video },
  { title: "Timetable", url: createPageUrl("Timetable"), icon: Calendar },
  { title: "Fees", url: createPageUrl("Fees"), icon: CreditCard },
  { title: "Documents", url: createPageUrl("Documents"), icon: ShieldCheck },
  { title: "Messages", url: createPageUrl("Messages"), icon: MessageSquareShare },
  { title: "Notifications", url: createPageUrl("Notifications"), icon: BellRing },
  { title: "Integrations", url: createPageUrl("IntegrationCenter"), icon: Settings2 },
  { title: "Profile", url: createPageUrl("Profile"), icon: User },
];

const mobileQuickAccessOrderByRole = {
  student: ["Dashboard", "Subjects & Marks", "Assignments", "Attendance"],
  teacher: ["Dashboard", "My Students", "Assignments", "Attendance"],
  parent: ["My Child", "Grades", "Attendance", "Alerts"],
  admin: ["Admin Dashboard", "Teacher Overview", "Assignments", "Attendance Edit"],
};

const navSectionOrder = ["Core", "Learning", "Teaching", "Family", "Communication", "Operations", "Account"];

const navSectionLookupByRole = {
  student: {
    Dashboard: "Core",
    "Subjects & Marks": "Core",
    Assignments: "Core",
    Attendance: "Core",
    Gradebook: "Learning",
    "Progress Reports": "Learning",
    Enrollments: "Learning",
    "Study Planner": "Learning",
    "Study Materials": "Learning",
    "AI Assistant": "Learning",
    "AI Auto-Grader": "Learning",
    Achievements: "Learning",
    "Live Classes": "Operations",
    "Virtual Classroom": "Operations",
    Timetable: "Operations",
    Fees: "Operations",
    Documents: "Operations",
    Notifications: "Communication",
    Profile: "Account",
  },
  teacher: {
    Dashboard: "Core",
    "My Students": "Core",
    Attendance: "Teaching",
    Marks: "Teaching",
    Assignments: "Teaching",
    "Schedule Class": "Teaching",
    "Live Sessions": "Teaching",
    "Virtual Classroom": "Teaching",
    Timetable: "Teaching",
    Messages: "Communication",
    Notifications: "Communication",
    Integrations: "Operations",
    Profile: "Account",
  },
  parent: {
    "My Child": "Core",
    Grades: "Family",
    Attendance: "Family",
    Alerts: "Family",
    Messages: "Communication",
    Notifications: "Communication",
    Documents: "Operations",
    "Live Classes": "Operations",
    "Virtual Classroom": "Operations",
    Fees: "Operations",
    Timetable: "Operations",
    Profile: "Account",
  },
  admin: {
    "Admin Dashboard": "Core",
    "Teacher Overview": "Core",
    "Attendance Edit": "Operations",
    Marks: "Operations",
    Assignments: "Operations",
    "Schedule Class": "Operations",
    "Live Sessions": "Operations",
    "Virtual Classroom": "Operations",
    Timetable: "Operations",
    Fees: "Operations",
    Documents: "Operations",
    Messages: "Communication",
    Notifications: "Communication",
    Integrations: "Operations",
    Profile: "Account",
  },
};

const pageDescriptions = {
  Dashboard: "Track progress, deadlines, and your next learning step in one place.",
  TeacherDashboard: "Review class performance and respond quickly to student needs.",
  ParentDashboard: "Stay up to date with your child's progress, attendance, and alerts.",
  Subjects: "See subjects, marks, and performance trends together.",
  TeacherStudents: "Manage student records and follow individual progress.",
  TeacherAttendance: "Capture attendance faster with mobile-friendly classroom tools.",
  Assignments: "Keep upcoming work, submissions, and due dates easy to follow.",
  TeacherAssignments: "Create, review, and manage assignments without extra steps.",
  Notifications: "Catch important updates without hunting through the app.",
  Profile: "Update personal information and review account details.",
  default: "A simpler school workspace designed for quick actions on web and mobile.",
};

const publicPages = new Set(["Welcome", "Home", "Login", "StudentLogin", "TeacherLogin", "ParentLogin", "AdminLogin"]);

function getPageHeading(currentPageName) {
  if (!currentPageName) return "Workspace";
  return currentPageName.replace(/([A-Z])/g, " $1").trim();
}

function buildGroupedNavItems(navItems, role) {
  const lookup = navSectionLookupByRole[role] || {};
  const grouped = navItems.reduce((accumulator, item) => {
    const section = lookup[item.title] || "More";
    if (!accumulator.has(section)) {
      accumulator.set(section, []);
    }
    accumulator.get(section).push(item);
    return accumulator;
  }, new Map());

  return [...navSectionOrder, "More"]
    .filter((section) => grouped.has(section))
    .map((section) => ({ section, items: grouped.get(section) }));
}

export default function Layout({ children, currentPageName }) {
  const location = useLocation();
  const { user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navScrollRef = useRef(null);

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

  const quickActions = useMemo(() => {
    const quickAccessOrder = mobileQuickAccessOrderByRole[role] || mobileQuickAccessOrderByRole.student;
    const navLookup = new Map(navItems.map((item) => [item.title, item]));

    return quickAccessOrder.map((title) => navLookup.get(title)).filter(Boolean).slice(0, 4);
  }, [navItems, role]);

  const groupedNavItems = useMemo(() => buildGroupedNavItems(navItems, role), [navItems, role]);
  const mobileNavCount = quickActions.length + 1;
  const currentPageDescription = pageDescriptions[currentPageName] || pageDescriptions.default;
  const pageHeading = getPageHeading(currentPageName);

  useEffect(() => {
    const container = navScrollRef.current;
    if (!container) {
      return;
    }

    const activeItem = container.querySelector('[data-nav-active="true"]');
    if (activeItem) {
      activeItem.scrollIntoView({
        block: "nearest",
        behavior: "smooth",
      });
    }
  }, [currentPageName]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, location.search, location.hash]);

  useEffect(() => {
    if (!mobileMenuOpen) {
      document.body.style.overflow = "";
      return undefined;
    }

    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  if (publicPages.has(currentPageName)) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#f8fbff_0%,#f4f8ff_42%,#eef4ff_100%)] text-slate-900">
      <div className="fixed left-0 right-0 top-0 z-50 border-b border-slate-200/80 bg-white/92 backdrop-blur-xl lg:hidden">
        <div className="flex items-center justify-between px-4 pb-3 pt-[max(0.9rem,env(safe-area-inset-top))]">
          <div className="min-w-0 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-cyan-500 shadow-lg shadow-blue-500/20">
              <GraduationCap className="h-6 w-6 text-white" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">EduTrackX AI</p>
              <p className="truncate text-xs text-slate-500 capitalize">{role} workspace</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 ? (
              <Link
                to={createPageUrl("Notifications")}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm"
              >
                <BellRing className="h-4 w-4 text-blue-600" />
                {unreadCount}
              </Link>
            ) : null}
            <Button variant="ghost" size="icon" className="rounded-2xl" onClick={() => setMobileMenuOpen((current) => !current)}>
              {mobileMenuOpen ? <X /> : <Menu />}
            </Button>
          </div>
        </div>
      </div>

      <aside
        className={`fixed left-0 top-0 z-[45] flex h-full w-[18.5rem] flex-col border-r border-slate-200/80 bg-white/92 backdrop-blur-xl transition-transform duration-300 lg:z-40 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0`}
      >
        <div className="shrink-0 border-b border-slate-200/80 p-6">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-cyan-500 shadow-lg shadow-blue-500/20">
              <GraduationCap className="h-7 w-7 text-white" />
            </div>
            <div>
              <h1 className="bg-gradient-to-r from-blue-700 via-indigo-600 to-cyan-500 bg-clip-text text-xl font-bold text-transparent">
                EduTrackX AI
              </h1>
              <p className="text-xs capitalize text-slate-500">{role} workspace</p>
            </div>
          </div>

          {user ? (
            <div className="mt-4 flex flex-wrap gap-2">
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
          <div className="mt-4">
            <PwaControls />
          </div>
        </div>

        <nav ref={navScrollRef} className="edutrackx-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-smooth p-4">
          <div className="space-y-6">
            {groupedNavItems.map((group) => (
              <div key={group.section}>
                <p className="px-3 text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">{group.section}</p>
                <div className="mt-2 space-y-1">
                  {group.items.map((item) => {
                    const isActive = location.pathname === item.url;
                    return (
                      <Link
                        key={item.title}
                        to={item.url}
                        onClick={() => setMobileMenuOpen(false)}
                        data-nav-active={isActive ? "true" : "false"}
                        className={`flex items-center gap-3 rounded-2xl px-4 py-3 transition-all duration-200 ${
                          isActive
                            ? "bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-500 text-white shadow-lg shadow-blue-500/25"
                            : "text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        <item.icon className="h-[1.15rem] w-[1.15rem]" />
                        <span className="font-medium">{item.title}</span>
                        {item.title === "Notifications" && unreadCount > 0 ? (
                          <Badge className={`ml-auto ${isActive ? "bg-white/20 text-white" : "bg-red-100 text-red-700"}`}>{unreadCount}</Badge>
                        ) : null}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </nav>

        <div className="shrink-0 border-t border-slate-200/80 bg-white/95 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {user ? (
            <div className="mb-3 flex items-center gap-3 rounded-3xl border border-slate-200 bg-slate-50/80 p-3 shadow-sm">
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
            className="min-h-12 w-full justify-center rounded-2xl border-red-200 bg-white text-red-600 shadow-sm hover:bg-red-50 hover:text-red-700"
            onClick={() => logout()}
          >
            <LogOut className="mr-2 h-4 w-4" />
            Logout
          </Button>
        </div>
      </aside>

      <main className="min-h-screen pb-28 pt-24 lg:ml-[18.5rem] lg:pb-8 lg:pt-0">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <div className="mb-5 hidden items-center justify-between gap-4 lg:flex">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">{role} workspace</p>
              <h2 className="mt-1 text-2xl font-bold text-slate-900">{pageHeading}</h2>
              <p className="mt-1 max-w-2xl text-sm text-slate-600">{currentPageDescription}</p>
            </div>
            <div className="flex items-center gap-3">
              {unreadCount > 0 ? (
                <Link
                  to={createPageUrl("Notifications")}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-blue-200 hover:text-blue-700"
                >
                  <BellRing className="h-4 w-4" />
                  {unreadCount} unread
                </Link>
              ) : null}
              <Button
                variant="outline"
                className="rounded-full border-red-200 bg-white text-red-600 shadow-sm hover:bg-red-50 hover:text-red-700"
                onClick={() => logout()}
              >
                <LogOut className="mr-2 h-4 w-4" />
                Logout
              </Button>
            </div>
          </div>

          <div className="mb-5 rounded-[1.75rem] border border-slate-200/70 bg-white/80 p-4 shadow-sm backdrop-blur-sm lg:hidden">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">{role} workspace</p>
            <h2 className="mt-1 text-xl font-bold text-slate-900">{pageHeading}</h2>
            <p className="mt-1 text-sm text-slate-600">{currentPageDescription}</p>
          </div>

          <div className="rounded-[2rem]">{children}</div>
        </div>
      </main>
      {quickActions.length > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/96 px-2 pb-[max(0.6rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-10px_30px_rgba(15,23,42,0.08)] backdrop-blur-xl lg:hidden">
          <div
            className="mx-auto grid max-w-lg gap-1.5 rounded-[1.75rem] border border-slate-200/70 bg-white/92 p-1.5 shadow-sm"
            style={{ gridTemplateColumns: `repeat(${mobileNavCount}, minmax(0, 1fr))` }}
          >
            {quickActions.map((item) => {
              const isActive = location.pathname === item.url;
              return (
                <Link
                  key={item.title}
                  to={item.url}
                  className={`flex min-h-[3.9rem] flex-col items-center justify-center rounded-2xl px-1.5 py-2 text-center transition ${
                    isActive
                      ? "bg-gradient-to-br from-blue-600 via-indigo-600 to-cyan-500 text-white shadow-lg shadow-blue-500/20"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <item.icon className="h-[1.15rem] w-[1.15rem]" />
                  <span className="mt-1 text-[10px] font-semibold leading-4 sm:text-[11px]">
                    {item.title.replace("Dashboard", "Home").replace("Assignments", "Tasks").replace("Subjects & Marks", "Subjects")}
                  </span>
                </Link>
              );
            })}
            <button
              type="button"
              className={`min-h-[3.9rem] rounded-2xl px-1.5 py-2 text-center transition ${
                mobileMenuOpen
                  ? "bg-slate-900 text-white shadow-lg shadow-slate-900/15"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
              onClick={() => setMobileMenuOpen((current) => !current)}
            >
              {mobileMenuOpen ? <X className="mx-auto h-[1.15rem] w-[1.15rem]" /> : <Menu className="mx-auto h-[1.15rem] w-[1.15rem]" />}
              <span className="mt-1 block text-[10px] font-semibold leading-4 sm:text-[11px]">Menu</span>
            </button>
          </div>
        </div>
      ) : null}

      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-30 bg-slate-950/35 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      ) : null}
    </div>
  );
}



