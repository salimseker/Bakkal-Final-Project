// Shown for every unknown shop address.

import { Link } from "react-router";
import { EmptyState, buttonClassName } from "../../components/ui/index.js";

export default function NotFoundPage() {
  return (
    <div className="container stack">
      <h1>Page not found</h1>
      <EmptyState
        icon="🧺"
        title="We could not find that page"
        description="The address may be mistyped, or the page has moved."
        action={
          <Link to="/products" className={buttonClassName()}>
            Browse products
          </Link>
        }
      />
    </div>
  );
}
