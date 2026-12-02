// Message for a list or page with nothing to show, with an optional action.
//   <EmptyState
//     title="No products match your filters"
//     description="Try another category or clear the filters."
//     action={<Button variant="secondary" onClick={clearFilters}>Clear filters</Button>}
//   />
// icon: optional decorative element (emoji or SVG), hidden from screen readers.

import { classNames } from "./classNames.js";
import "./EmptyState.css";

export default function EmptyState({ title, description, icon, action, className }) {
  return (
    <div className={classNames("empty-state", className)}>
      {icon && (
        <div className="empty-state__icon" aria-hidden="true">
          {icon}
        </div>
      )}
      <p className="empty-state__title">{title}</p>
      {description && <p className="empty-state__description">{description}</p>}
      {action && <div className="empty-state__action">{action}</div>}
    </div>
  );
}
