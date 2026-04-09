import React, { createContext, useState, useContext, useEffect } from "react";
import { auth } from "@/api";
import { authProviderConfig } from "@/lib/supabase";

const AuthContext = createContext();

function getLogoutRedirectForRole(role) {
  const normalizedRole = String(role || "").toLowerCase();

  if (normalizedRole === "teacher") {
    return "/teacherlogin";
  }

  if (normalizedRole === "parent") {
    return "/parentlogin";
  }

  if (normalizedRole === "admin") {
    return "/adminlogin";
  }

  return "/studentlogin";
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isLoadingPublicSettings, setIsLoadingPublicSettings] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [appPublicSettings, setAppPublicSettings] = useState(null);

  useEffect(() => {
    checkUserAuth();

    const unsubscribe = auth.onAuthStateChange((nextUser) => {
      setUser(nextUser);
      setIsAuthenticated(Boolean(nextUser));
      setAuthError(null);
      setAppPublicSettings({ provider: "supabase", googleOAuthEnabled: authProviderConfig.googleEnabled });
      setIsLoadingAuth(false);
    });

    return unsubscribe;
  }, []);

  const checkAppState = async () => {
    await checkUserAuth();
  };

  const checkUserAuth = async () => {
    try {
      setAuthError(null);
      setIsLoadingAuth(true);
      const currentUser = await auth.me();
      setUser(currentUser);
      setIsAuthenticated(Boolean(currentUser));
      setAppPublicSettings({ provider: "supabase", googleOAuthEnabled: authProviderConfig.googleEnabled });
    } catch (error) {
      console.error("User auth check failed:", error);
      setUser(null);
      setIsAuthenticated(false);
      setAuthError(error);
      setAppPublicSettings({ provider: "supabase", googleOAuthEnabled: authProviderConfig.googleEnabled });
    } finally {
      setIsLoadingAuth(false);
    }
  };

  const signIn = async (credentials) => {
    setAuthError(null);
    const currentUser = await auth.signIn(credentials);
    setUser(currentUser);
    setIsAuthenticated(true);
    return currentUser;
  };

  const signUp = async (details) => {
    setAuthError(null);
    const result = await auth.signUp(details);
    if (result.user && !result.needsEmailConfirmation) {
      setUser(result.user);
      setIsAuthenticated(true);
    }
    return result;
  };

  const signInWithGoogle = async (options) => {
    setAuthError(null);
    return auth.signInWithGoogle(options);
  };

  const logout = (shouldRedirect = true) => {
    const redirectUrl = getLogoutRedirectForRole(user?.role);
    setUser(null);
    setIsAuthenticated(false);

    if (shouldRedirect) {
      auth.logout(redirectUrl);
    } else {
      auth.logout();
    }
  };

  const navigateToLogin = () => {
    auth.redirectToLogin(window.location.href);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        signIn,
        signUp,
        signInWithGoogle,
        setUser,
        checkUserAuth,
        checkAppState,
        logout,
        navigateToLogin,
        isLoadingAuth,
        isLoadingPublicSettings,
        authError,
        appPublicSettings,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
