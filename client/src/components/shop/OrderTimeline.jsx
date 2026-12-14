// Order tracking steps: Received → Preparing → On the way → Delivered, each
// with the time it was reached. The current step is highlighted and marked
// with aria-current="step"; every step also says its state in words, so
// nothing depends on color. A cancelled order ends with a "Cancelled" step.
//   <OrderTimeline status={order.status} history={order.history} />

import { formatDateTime } from "../../utils/dates.js";
import { classNames, getOrderStatus } from "../ui/index.js";
import { CANCELLED, timelineSteps } from "./orderTimelineSteps.js";
import "./OrderTimeline.css";

const STATE_TEXT = Object.freeze({
  done: "completed",
  current: "current step",
  upcoming: "not reached yet",
});

const MARKS = Object.freeze({ done: "✓", current: "●", upcoming: "○", cancelled: "✕" });

export default function OrderTimeline({ status, history }) {
  const steps = timelineSteps(status, history);

  return (
    <ol className="order-timeline">
      {steps.map((step) => {
        const isCancelled = step.status === CANCELLED;
        const mark = isCancelled ? MARKS.cancelled : MARKS[step.state];
        return (
          <li
            key={step.status}
            className={classNames(
              "order-timeline__step",
              `order-timeline__step--${isCancelled ? "cancelled" : step.state}`,
              step.isCurrent && "order-timeline__step--highlight",
            )}
            aria-current={step.isCurrent ? "step" : undefined}
          >
            <span className="order-timeline__mark" aria-hidden="true">
              {mark}
            </span>
            <span className="order-timeline__text">
              <span className="order-timeline__label">
                {getOrderStatus(step.status).label}
                <span className="visually-hidden">, {STATE_TEXT[step.state]}</span>
              </span>
              {step.time && (
                <time className="order-timeline__time" dateTime={step.time}>
                  {formatDateTime(step.time)}
                </time>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
