// Button classes without the <button> element, for links that look like buttons:
//   <Link to="/products" className={buttonClassName({ variant: "secondary" })}>Shop now</Link>

import { classNames } from "./classNames.js";
// The styles live here, so a <Link> styled as a button works without <Button>.
import "./Button.css";

export function buttonClassName({ variant = "primary", size = "md", isFullWidth = false, className } = {}) {
  return classNames("btn", `btn--${variant}`, `btn--${size}`, isFullWidth && "btn--full", className);
}
