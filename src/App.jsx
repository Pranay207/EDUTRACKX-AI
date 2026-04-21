import "./App.css";
import { Component, Suspense } from "react";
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

const LayoutWrapper = ({ children, currentPageName }) =>
  Layout ? <Layout currentPageName={currentPageName}>{children}</Layout> : <>{children}</>;

const AppLoadingScreen = () => (
  <div className="fixed inset-0 flex items-center justify-center bg-[#07111f]">
    <div className="text-center">
      <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-white/15 border-t-cyan-400" />
      <p className="mt-4 text-sm font-medium tracking-wide text-white/70">Loading EduTrackX...</p>
    </div>
  </div>
);

class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    console.error("Route rendering failed:", error);
  }

  componentDidUpdate(prevProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null });
    }
  }

  render() {
    if (this.state.error) {
      const errorMessage =
        this.state.error?.message || "A route, component, or lazy-loaded chunk failed while rendering.";

      return (
        <div className="fixed inset-0 flex items-center justify-center bg-[#07111f] px-6 text-center text-white">
          <div className="max-w-lg rounded-3xl border border-white/10 bg-white/5 p-8 shadow-2xl shadow-black/20 backdrop-blur-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-cyan-300">Something went wrong</p>
            <h2 className="mt-3 text-2xl font-bold">This page failed to render.</h2>
            <p className="mt-3 text-sm leading-7 text-white/65">
              {errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex items-center justify-center rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-cyan-500/25 transition hover:opacity-95"
            >
              Refresh page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

const getCurrentPageName = (pathname) => {
  if (pathname === "/") {
    return mainPageKey;
  }

  const normalizedPath = pathname.replace(/^\/+/, "");
  const pageEntry = Object.keys(Pages).find((pageName) => pageName.toLowerCase() === normalizedPath.toLowerCase());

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
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-slate-800" />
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
    <RouteErrorBoundary resetKey={`${location.pathname}${location.search}${location.hash}`}>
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
    </RouteErrorBoundary>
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
