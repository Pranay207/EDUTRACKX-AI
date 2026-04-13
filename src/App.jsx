import "./App.css";
import { Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClientInstance } from "@/lib/query-client";
import VisualEditAgent from "@/lib/VisualEditAgent";
import NavigationTracker from "@/lib/NavigationTracker";
import { pagesConfig } from "./pages.config";
import { BrowserRouter as Router, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { setupIframeMessaging } from "./lib/iframe-messaging";
import PageNotFound from "./lib/PageNotFound";
import { AuthProvider, useAuth } from "@/lib/AuthContext";
import { canAccessPage, getDefaultPageForRole } from "@/lib/roleAccess";

const { Pages, Layout, mainPage } = pagesConfig;
const mainPageKey = mainPage ?? Object.keys(Pages)[0];
const MainPage = mainPageKey ? Pages[mainPageKey] : () => null;

setupIframeMessaging();

const LayoutWrapper = ({ children, currentPageName }) => Layout ?
  <Layout currentPageName={currentPageName}>{children}</Layout>
  : <>{children}</>;

const AppLoadingScreen = () => (
  <div className="fixed inset-0 flex items-center justify-center bg-white/70 backdrop-blur-sm">
    <div className="h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-slate-800" />
  </div>
);

const getCurrentPageName = (pathname) => {
  if (pathname === '/') {
    return mainPageKey;
  }

  const normalizedPath = pathname.replace(/^\/+/, '');
  const pageEntry = Object.keys(Pages).find(
    (pageName) => pageName.toLowerCase() === normalizedPath.toLowerCase()
  );

  return pageEntry ?? mainPageKey;
};

const getLoginRouteForPage = (pageName) => {
  if (String(pageName || "").startsWith("Teacher")) {
    return "/teacherlogin";
  }

  if (String(pageName || "").startsWith("Parent")) {
    return "/parentlogin";
  }

  if (pageName === "AdminLogin") {
    return "/adminlogin";
  }

  return "/studentlogin";
};

const AuthenticatedApp = () => {
  const location = useLocation();
  const currentPageName = getCurrentPageName(location.pathname);
  const { user, isAuthenticated, isLoadingAuth, isLoadingPublicSettings } = useAuth();
  const isPublicPage =
    currentPageName === "Welcome" ||
    currentPageName === "Home" ||
    currentPageName === "Login" ||
    currentPageName === "StudentLogin" ||
    currentPageName === "TeacherLogin" ||
    currentPageName === "ParentLogin" ||
    currentPageName === "AdminLogin";
  const redirectTarget = `${location.pathname}${location.search}${location.hash}`;
  const loginUrl = `${getLoginRouteForPage(currentPageName)}?redirect=${encodeURIComponent(redirectTarget)}`;
  const fallbackRedirect = getDefaultPageForRole(user?.role);
  const loginRedirect = new URLSearchParams(location.search).get("redirect") || fallbackRedirect;

  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!isAuthenticated && !isPublicPage) {
    return <Navigate to={loginUrl} replace />;
  }

  if (
    isAuthenticated &&
    (currentPageName === "Login" ||
      currentPageName === "StudentLogin" ||
      currentPageName === "TeacherLogin" ||
      currentPageName === "ParentLogin" ||
      currentPageName === "AdminLogin")
  ) {
    return <Navigate to={loginRedirect} replace />;
  }

  if (isAuthenticated && !isPublicPage && !canAccessPage(user?.role, currentPageName)) {
    return <Navigate to={fallbackRedirect} replace />;
  }

  return (
    <LayoutWrapper currentPageName={currentPageName}>
      <Suspense fallback={<AppLoadingScreen />}>
        <Routes>
          <Route path="/" element={<MainPage />} />
          {Object.entries(Pages).map(([path, Page]) => (
            <Route key={path} path={`/${path}`} element={<Page />} />
          ))}
          <Route path="*" element={<PageNotFound />} />
        </Routes>
      </Suspense>
    </LayoutWrapper>
  );
};


function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <NavigationTracker />
          <AuthenticatedApp />
        </Router>
        <Toaster />
        <VisualEditAgent />
      </QueryClientProvider>
    </AuthProvider>
  );
}

export default App;
