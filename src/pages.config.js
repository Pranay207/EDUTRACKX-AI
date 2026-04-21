/**
 * pages.config.js - Page routing configuration
 * 
 * This file is AUTO-GENERATED. Do not add imports or modify PAGES manually.
 * Pages are auto-registered when you create files in the ./pages/ folder.
 * 
 * THE ONLY EDITABLE VALUE: mainPage
 * This controls which page is the landing page (shown when users visit the app).
 * 
 * Example file structure:
 * 
 *   import HomePage from './pages/HomePage';
 *   import Dashboard from './pages/Dashboard';
 *   import Settings from './pages/Settings';
 *   
 *   export const PAGES = {
 *       "HomePage": HomePage,
 *       "Dashboard": Dashboard,
 *       "Settings": Settings,
 *   }
 *   
 *   export const pagesConfig = {
 *       mainPage: "HomePage",
 *       Pages: PAGES,
 *   };
 * 
 * Example with Layout (wraps all pages):
 *
 *   import Home from './pages/Home';
 *   import Settings from './pages/Settings';
 *   import __Layout from './Layout.jsx';
 *
 *   export const PAGES = {
 *       "Home": Home,
 *       "Settings": Settings,
 *   }
 *
 *   export const pagesConfig = {
 *       mainPage: "Home",
 *       Pages: PAGES,
 *       Layout: __Layout,
 *   };
 *
 * To change the main page from HomePage to Dashboard, use find_replace:
 *   Old: mainPage: "HomePage",
 *   New: mainPage: "Dashboard",
 *
 * The mainPage value must match a key in the PAGES object exactly.
 */
import { lazy } from 'react';
import __Layout from './Layout.jsx';

const AIAssistant = lazy(() => import('./pages/AIAssistant'));
const AIGrader = lazy(() => import('./pages/AIGrader'));
const AdminLogin = lazy(() => import('./pages/AdminLogin'));
const Achievements = lazy(() => import('./pages/Achievements'));
const Assignments = lazy(() => import('./pages/Assignments'));
const Attendance = lazy(() => import('./pages/Attendance'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Documents = lazy(() => import('./pages/Documents'));
const Enrollments = lazy(() => import('./pages/Enrollments'));
const Fees = lazy(() => import('./pages/Fees'));
const Gradebook = lazy(() => import('./pages/Gradebook'));
const Home = lazy(() => import('./pages/Home'));
const IntegrationCenter = lazy(() => import('./pages/IntegrationCenter'));
const Login = lazy(() => import('./pages/Login'));
const LiveClasses = lazy(() => import('./pages/LiveClasses'));
const LiveSessions = lazy(() => import('./pages/LiveSessions'));
const VirtualClassroom = lazy(() => import('./pages/VirtualClassroom'));
const Messages = lazy(() => import('./pages/Messages'));
const Notifications = lazy(() => import('./pages/Notifications'));
const ParentLogin = lazy(() => import('./pages/ParentLogin'));
const ParentAlerts = lazy(() => import('./pages/ParentAlerts'));
const ParentAttendance = lazy(() => import('./pages/ParentAttendance'));
const ParentDashboard = lazy(() => import('./pages/ParentDashboard'));
const ParentGrades = lazy(() => import('./pages/ParentGrades'));
const Profile = lazy(() => import('./pages/Profile'));
const ProgressReports = lazy(() => import('./pages/ProgressReports'));
const ScheduleClass = lazy(() => import('./pages/ScheduleClass'));
const StudentLogin = lazy(() => import('./pages/StudentLogin'));
const StudyMaterials = lazy(() => import('./pages/StudyMaterials'));
const StudyPlanner = lazy(() => import('./pages/StudyPlanner'));
const Subjects = lazy(() => import('./pages/Subjects'));
const TeacherAssignments = lazy(() => import('./pages/TeacherAssignments'));
const TeacherAttendance = lazy(() => import('./pages/TeacherAttendance'));
const TeacherDashboard = lazy(() => import('./pages/TeacherDashboard'));
const TeacherLogin = lazy(() => import('./pages/TeacherLogin'));
const TeacherMarks = lazy(() => import('./pages/TeacherMarks'));
const TeacherStudents = lazy(() => import('./pages/TeacherStudents'));
const Timetable = lazy(() => import('./pages/Timetable'));
const Welcome = lazy(() => import('./pages/Welcome'));


export const PAGES = {
    "AIAssistant": AIAssistant,
    "AIGrader": AIGrader,
    "AdminLogin": AdminLogin,
    "Achievements": Achievements,
    "Assignments": Assignments,
    "Attendance": Attendance,
    "Dashboard": Dashboard,
    "Documents": Documents,
    "Enrollments": Enrollments,
    "Fees": Fees,
    "Gradebook": Gradebook,
    "Home": Home,
    "IntegrationCenter": IntegrationCenter,
    "Login": Login,
    "LiveClasses": LiveClasses,
    "LiveSessions": LiveSessions,
    "VirtualClassroom": VirtualClassroom,
    "Messages": Messages,
    "Notifications": Notifications,
    "ParentLogin": ParentLogin,
    "ParentAlerts": ParentAlerts,
    "ParentAttendance": ParentAttendance,
    "ParentDashboard": ParentDashboard,
    "ParentGrades": ParentGrades,
    "Profile": Profile,
    "ProgressReports": ProgressReports,
    "ScheduleClass": ScheduleClass,
    "StudentLogin": StudentLogin,
    "StudyMaterials": StudyMaterials,
    "StudyPlanner": StudyPlanner,
    "Subjects": Subjects,
    "TeacherAssignments": TeacherAssignments,
    "TeacherAttendance": TeacherAttendance,
    "TeacherDashboard": TeacherDashboard,
    "TeacherLogin": TeacherLogin,
    "TeacherMarks": TeacherMarks,
    "TeacherStudents": TeacherStudents,
    "Timetable": Timetable,
    "Welcome": Welcome,
}

export const pagesConfig = {
    mainPage: "Welcome",
    Pages: PAGES,
    Layout: __Layout,
};
