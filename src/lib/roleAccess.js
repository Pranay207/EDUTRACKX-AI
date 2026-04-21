function normalizeAccessRole(role) {
  const value = String(role || "").toLowerCase();
  return value === "user" || value === "student" || !value ? "student" : value;
}

export const PAGE_ROLE_ACCESS = {
  Home: ["student", "teacher", "parent", "admin"],
  Login: ["student", "teacher", "parent", "admin"],
  Messages: ["teacher", "parent", "admin"],
  StudentLogin: ["student", "teacher", "parent", "admin"],
  TeacherLogin: ["student", "teacher", "parent", "admin"],
  ParentLogin: ["student", "teacher", "parent", "admin"],
  AdminLogin: ["student", "teacher", "parent", "admin"],
  Dashboard: ["student", "admin"],
  Documents: ["student", "parent", "admin"],
  Subjects: ["student", "admin"],
  Enrollments: ["student", "admin"],
  Fees: ["student", "parent", "admin"],
  Gradebook: ["student", "admin"],
  ProgressReports: ["student", "admin"],
  AIGrader: ["student", "admin"],
  Achievements: ["student", "admin"],
  Assignments: ["student", "admin"],
  Attendance: ["student", "admin"],
  Timetable: ["student", "teacher", "parent", "admin"],
  StudyPlanner: ["student", "admin"],
  StudyMaterials: ["student", "admin"],
  AIAssistant: ["student", "admin"],
  Notifications: ["student", "teacher", "parent", "admin"],
  Profile: ["student", "teacher", "parent", "admin"],
  VirtualClassroom: ["student", "teacher", "parent", "admin"],
  ScheduleClass: ["teacher", "admin"],
  LiveSessions: ["teacher", "admin"],
  TeacherDashboard: ["teacher", "admin"],
  TeacherStudents: ["teacher", "admin"],
  TeacherMarks: ["teacher", "admin"],
  TeacherAttendance: ["teacher", "admin"],
  TeacherAssignments: ["teacher", "admin"],
  IntegrationCenter: ["teacher", "admin"],
  ParentDashboard: ["parent"],
  ParentGrades: ["parent"],
  ParentAttendance: ["parent"],
  ParentAlerts: ["parent"],
};

export function getDefaultPageForRole(role) {
  const normalizedRole = normalizeAccessRole(role);
  if (normalizedRole === "teacher") return "/teacherdashboard";
  if (normalizedRole === "parent") return "/parentdashboard";
  return "/dashboard";
}

export function canAccessPage(role, pageName) {
  const allowedRoles = PAGE_ROLE_ACCESS[pageName];
  if (!allowedRoles) return true;
  return allowedRoles.includes(normalizeAccessRole(role));
}
