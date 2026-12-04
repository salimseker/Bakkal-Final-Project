// Access to the logged-in user and the auth actions.
//   const { user, isLoading, login, register, logout, refresh } = useAuth();
// Must be used inside <AuthProvider> (set up in App.jsx).

import { useContext } from "react";
import { AuthContext } from "../context/auth.js";

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) {
    throw new Error("useAuth must be used inside <AuthProvider>.");
  }
  return auth;
}
