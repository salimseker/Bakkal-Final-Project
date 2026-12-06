// Shown for every unknown /admin/... address, inside the admin layout.

import { Link } from "react-router";
import { EmptyState, buttonClassName } from "../../components/ui/index.js";

export default function AdminNotFoundPage() {
  return (
    <div className="stack">
      <h1>Page not found</h1>
      <EmptyState
        title="This admin page does not exist"
        description="The address may be mistyped. Use the menu to open a section."
        action={
          <Link to="/admin" className={buttonClassName({ variant: "secondary" })}>
            Go to the dashboard
          </Link>
        }
      />
    </div>
  );
}
