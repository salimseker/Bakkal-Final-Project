// One number on the dashboard, as a card that links to the matching list.
//   <StatCard label="Waiting orders" value="3" note="Received or preparing" tone="warning" to="/admin/orders" />
// tone: "neutral" | "warning" (amber) | "danger" (red). The tone only repeats
// what `note` says in words, so the color is never the only signal.

import { Link } from "react-router";
import { classNames } from "../ui/index.js";
import "./StatCard.css";

export default function StatCard({ label, value, note, tone = "neutral", to }) {
  const content = (
    <>
      <span className="stat-card__label">{label}</span>
      <span className="stat-card__value">{value}</span>
      {note && <span className="stat-card__note">{note}</span>}
    </>
  );
  const className = classNames("stat-card", `stat-card--${tone}`);

  return to ? (
    <Link to={to} className={classNames(className, "stat-card--link")}>
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
  );
}
