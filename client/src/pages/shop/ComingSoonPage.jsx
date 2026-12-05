// Temporary content for shop pages that are built on later days of the plan.
// Each route in shopRoutes.jsx replaces it with the real page.

import { Link } from "react-router";
import { EmptyState, buttonClassName } from "../../components/ui/index.js";

export default function ComingSoonPage({ title }) {
  return (
    <div className="container stack">
      <h1>{title}</h1>
      <EmptyState
        title="This page is on its way"
        description="It will be ready in an upcoming version of the shop."
        action={
          <Link to="/" className={buttonClassName({ variant: "secondary" })}>
            Back to home
          </Link>
        }
      />
    </div>
  );
}
