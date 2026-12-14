// Row of status filter buttons with order counts: All (55), Received (3) …
// The pressed button is announced with aria-pressed; counts come from
// meta.statusCounts and are hidden until the first list has loaded.

import { ORDER_STATUS, classNames } from "../../../components/ui/index.js";
import { ALL_STATUSES } from "./orderFilters.js";

const TABS = Object.freeze([
  { value: ALL_STATUSES, label: "All" },
  ...Object.entries(ORDER_STATUS).map(([value, { label }]) => ({ value, label })),
]);

function countFor(value, statusCounts) {
  if (!statusCounts) return null;
  if (value !== ALL_STATUSES) return statusCounts[value] ?? 0;
  return Object.values(statusCounts).reduce((sum, count) => sum + count, 0);
}

export default function OrderStatusTabs({ value, statusCounts, onChange }) {
  return (
    <div className="admin-order-tabs" role="group" aria-label="Show orders by status">
      {TABS.map((tab) => {
        const count = countFor(tab.value, statusCounts);
        const isPressed = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            className={classNames("admin-order-tabs__tab", isPressed && "admin-order-tabs__tab--pressed")}
            aria-pressed={isPressed}
            aria-label={count === null ? undefined : `${tab.label}, ${count} ${count === 1 ? "order" : "orders"}`}
            onClick={() => onChange(tab.value)}
          >
            {tab.label}
            {count !== null && <span className="admin-order-tabs__count">{count}</span>}
          </button>
        );
      })}
    </div>
  );
}
