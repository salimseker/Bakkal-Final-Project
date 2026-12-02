// Small colored label. Always put meaningful text inside: color alone is not enough.
//   <Badge tone="danger">-20%</Badge>
//   <Badge tone="warning" hasDot>Only 3 left</Badge>
// tone: "neutral" | "success" | "warning" | "danger" | "info"

import { classNames } from "./classNames.js";
import "./Badge.css";

export default function Badge({ tone = "neutral", hasDot = false, className, children }) {
  return (
    <span className={classNames("badge", `badge--${tone}`, hasDot && "badge--dot", className)}>
      {children}
    </span>
  );
}
