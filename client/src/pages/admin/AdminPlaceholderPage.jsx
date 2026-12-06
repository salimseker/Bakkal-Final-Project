// Temporary content for admin pages that are built on later days of the plan.
// Each route in adminRoutes.jsx replaces it with the real page.

import { EmptyState } from "../../components/ui/index.js";

export default function AdminPlaceholderPage({ title }) {
  return (
    <div className="stack">
      <h1>{title}</h1>
      <EmptyState title="Coming soon" description="This part of the management panel is being built." />
    </div>
  );
}
