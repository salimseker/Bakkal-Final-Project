// Guards the whole admin panel.
//   <Route path="/admin" element={<AdminRoute />}> ...admin routes... </Route>
// Session still loading → spinner. Logged out → /login?next=<current path>.
// Logged in as a customer → "No access" page. Admin → the admin routes.

import { Navigate, Outlet, useLocation } from "react-router";
import { useAuth } from "../../hooks/useAuth.js";
import NoAccessPage from "../../pages/admin/NoAccessPage.jsx";
import { ROLES } from "../../utils/constants.js";
import { Spinner } from "../ui/index.js";

export default function AdminRoute() {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="container" style={{ paddingBlock: "var(--space-7)" }}>
        <Spinner size="lg" label="Checking your session…" />
      </div>
    );
  }

  if (!user) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }

  if (user.role !== ROLES.ADMIN) {
    return <NoAccessPage />;
  }

  return <Outlet />;
}
