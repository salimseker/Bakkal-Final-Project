// Logged-in user for the whole app. <AuthProvider> wraps the routes in App.jsx;
// components call the useAuth() hook:
//   const { user, isLoading, login, register, logout, refresh } = useAuth();
// On start it asks GET /api/auth/me once: 401 simply means "logged out".

import { useCallback, useEffect, useMemo, useState } from "react";
import * as authApi from "../api/auth.js";
import { AuthContext } from "./auth.js";

const UNAUTHORIZED_STATUS = 401;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Returns the current user (or null). Errors other than 401 are rethrown.
  const refresh = useCallback(async ({ signal } = {}) => {
    try {
      const currentUser = await authApi.me({ signal });
      setUser(currentUser);
      return currentUser;
    } catch (error) {
      if (error?.status !== UNAUTHORIZED_STATUS) throw error;
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    authApi
      .me({ signal: controller.signal })
      // 401 (or a network/server problem) means "logged out"; pages show their own errors.
      .then(
        (currentUser) => !controller.signal.aborted && setUser(currentUser),
        () => !controller.signal.aborted && setUser(null),
      )
      .finally(() => !controller.signal.aborted && setIsLoading(false));
    return () => controller.abort();
  }, []);

  const login = useCallback(async (credentials) => {
    const loggedIn = await authApi.login(credentials);
    setUser(loggedIn);
    return loggedIn;
  }, []);

  const register = useCallback(async (fields) => {
    const created = await authApi.register(fields);
    setUser(created);
    return created;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch (error) {
      // An expired session is already logged out on the server.
      if (error?.status !== UNAUTHORIZED_STATUS) throw error;
    }
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, isLoading, login, register, logout, refresh, setUser }),
    [user, isLoading, login, register, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
