// White surface with a border, rounded corners and padding.
//   <Card>...</Card>
//   <Card as="section" padding="lg" aria-labelledby="summary-title">...</Card>
//   <Card as="article" padding="none">image flush to the edges</Card>
// padding: "none" | "sm" | "md" | "lg"   as: any element tag (default "div")

import { classNames } from "./classNames.js";
import "./Card.css";

export default function Card({ as: Element = "div", padding = "md", className, children, ...rest }) {
  return (
    <Element className={classNames("card", `card--padding-${padding}`, className)} {...rest}>
      {children}
    </Element>
  );
}
