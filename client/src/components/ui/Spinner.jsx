// Rotating loading indicator.
//   <Spinner />                         announces "Loading…" to screen readers
//   <Spinner size="lg" label="Loading orders…" />
//   <Spinner size="sm" label={null} />  decorative only (e.g. inside a busy button)
// size: "sm" | "md" | "lg"

import { classNames } from "./classNames.js";
import "./Spinner.css";

export default function Spinner({ size = "md", label = "Loading…", className }) {
  const hasLabel = Boolean(label);

  return (
    <span
      className={classNames("spinner", `spinner--${size}`, className)}
      role={hasLabel ? "status" : undefined}
      aria-hidden={hasLabel ? undefined : true}
    >
      {hasLabel && <span className="visually-hidden">{label}</span>}
    </span>
  );
}
