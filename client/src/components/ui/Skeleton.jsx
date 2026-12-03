// Grey placeholder shown while data loads. Hidden from screen readers; put
// aria-busy="true" on the region that is loading instead.
//   <Skeleton count={3} />                          three text lines
//   <Skeleton shape="rect" height={160} />          image or card area
//   <Skeleton shape="circle" width={40} height={40} />
// shape: "text" | "rect" | "circle"   width / height: number (px) or CSS string

import { classNames } from "./classNames.js";
import "./Skeleton.css";

export default function Skeleton({ shape = "text", width, height, count = 1, className }) {
  const itemClassName = classNames("skeleton", `skeleton--${shape}`, className);
  const style = { width, height };

  if (count <= 1) {
    return <span className={itemClassName} style={style} aria-hidden="true" />;
  }

  return (
    <span className="skeleton-group" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className={itemClassName} style={style} />
      ))}
    </span>
  );
}
