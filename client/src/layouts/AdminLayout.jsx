// Frame of every admin page: skip link, the admin sidebar (a top bar on small
// screens) and the page itself. Pages are lazy-loaded, so the Suspense
// fallback lives here.

import { Suspense } from "react";
import { Outlet } from "react-router";
import AdminSidebar from "../components/admin/AdminSidebar.jsx";
import { Spinner } from "../components/ui/index.js";
import "./AdminLayout.css";

export default function AdminLayout() {
  return (
    <div className="admin-layout">
      <a className="skip-link" href="#admin-main">
        Skip to main content
      </a>
      <AdminSidebar />
      <main id="admin-main" className="admin-layout__content" tabIndex={-1}>
        <Suspense
          fallback={
            <div className="admin-layout__loading">
              <Spinner size="lg" label="Loading page…" />
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
