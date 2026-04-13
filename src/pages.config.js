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
import AIAssistant from './pages/AIAssistant';
import AIGrader from './pages/AIGrader';
import AdminLogin from './pages/AdminLogin';
import Achievements from './pages/Achievements';
import Assignments from './pages/Assignments';
import Attendance from './pages/Attendance';
import Dashboard from './pages/Dashboard';
import Documents from './pages/Documents';
import Enrollments from './pages/Enrollments';
import Fees from './pages/Fees';
import Gradebook from './pages/Gradebook';
import Home from './pages/Home';
import IntegrationCenter from './pages/IntegrationCenter';
import Login from './pages/Login';
import Messages from './pages/Messages';
import Notifications from './pages/Notifications';
import ParentLogin from './pages/ParentLogin';
import ParentAlerts from './pages/ParentAlerts';
import ParentAttendance from './pages/ParentAttendance';
import ParentDashboard from './pages/ParentDashboard';
import ParentGrades from './pages/ParentGrades';
import Profile from './pages/Profile';
import ProgressReports from './pages/ProgressReports';
import StudentLogin from './pages/StudentLogin';
import StudyMaterials from './pages/StudyMaterials';
import StudyPlanner from './pages/StudyPlanner';
import Subjects from './pages/Subjects';
import TeacherAssignments from './pages/TeacherAssignments';
import TeacherAttendance from './pages/TeacherAttendance';
import TeacherDashboard from './pages/TeacherDashboard';
import TeacherLogin from './pages/TeacherLogin';
import TeacherMarks from './pages/TeacherMarks';
import TeacherStudents from './pages/TeacherStudents';
import Timetable from './pages/Timetable';
import __Layout from './Layout.jsx';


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
    "Messages": Messages,
    "Notifications": Notifications,
    "ParentLogin": ParentLogin,
    "ParentAlerts": ParentAlerts,
    "ParentAttendance": ParentAttendance,
    "ParentDashboard": ParentDashboard,
    "ParentGrades": ParentGrades,
    "Profile": Profile,
    "ProgressReports": ProgressReports,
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
}

export const pagesConfig = {
    mainPage: "Home",
    Pages: PAGES,
    Layout: __Layout,
};
