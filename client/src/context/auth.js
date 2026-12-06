// Auth context object, kept apart from AuthProvider so that fast refresh keeps
// working (a component file should export components only). Use the useAuth()
// hook from hooks/useAuth.js to read it.

import { createContext } from "react";

export const AuthContext = createContext(null);
