// Shown when a logged-in customer opens an /admin address.

import { Link } from "react-router";
import { EmptyState, buttonClassName } from "../../components/ui/index.js";

export default function NoAccessPage() {
  return (
    <main className="container stack" style={{ paddingBlock: "var(--space-7)" }}>
      <h1>No access</h1>
      <EmptyState
        icon="🔒"
        title="This area is for the store staff"
        description="Your account cannot open the management panel. You can keep shopping as usual."
        action={
          <Link to="/" className={buttonClassName()}>
            Back to the shop
          </Link>
        }
      />
    </main>
  );
}
