// Guards the login and register pages: a logged-in user skips them and goes to
// the `next` page from the URL (only same-site paths), or home.
//   <Route element={<GuestRoute />}> <Route path="/login" ... /> </Route>

import { Navigate, Outlet, useSearchParams } from "react-router";
import { useAuth } from "../../hooks/useAuth.js";
import { ROLES } from "../../utils/constants.js";
import { safeNextPath } from "./safeNextPath.js";

export default function GuestRoute() {
  const { user, isLoading } = useAuth();
  const [searchParams] = useSearchParams();

  if (isLoading || !user) return <Outlet />;

  const fallback = user.role === ROLES.ADMIN ? "/admin" : "/";
  return <Navigate to={safeNextPath(searchParams.get("next"), fallback)} replace />;
}
