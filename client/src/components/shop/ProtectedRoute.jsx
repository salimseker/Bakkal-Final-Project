// Guards customer-only pages (checkout, orders, favorites, account).
//   <Route element={<ProtectedRoute />}> ...customer routes... </Route>
// Logged out → /login?next=<current path>. An admin is sent to the admin panel,
// because the customer endpoints answer 403 for admins.

import { Navigate, Outlet, useLocation } from "react-router";
import { Spinner } from "../ui/index.js";
import { useAuth } from "../../hooks/useAuth.js";
import { ROLES } from "../../utils/constants.js";

export default function ProtectedRoute() {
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

  if (user.role === ROLES.ADMIN) {
    return <Navigate to="/admin" replace />;
  }

  return <Outlet />;
}
