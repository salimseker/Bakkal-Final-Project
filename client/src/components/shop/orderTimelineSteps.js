// Steps of the order tracking timeline, built from the order status and its
// history list. Kept apart from OrderTimeline.jsx so that fast
// refresh keeps working (a component file exports components only).

import { ORDER_STATUS_FLOW } from "../ui/index.js";

export const CANCELLED = "cancelled";

/** First time each status was reached, from the history list. */
function reachedTimes(history) {
  return history.reduce(
    (times, entry) => (entry.status in times ? times : { ...times, [entry.status]: entry.changedAt }),
    {},
  );
}

/** The steps to draw: the normal flow, cut after the last reached step when cancelled. */
export function timelineSteps(status, history = []) {
  const times = reachedTimes(history);
  if (status === CANCELLED) {
    const reached = ORDER_STATUS_FLOW.filter((step) => step in times);
    return [
      ...reached.map((step) => ({ status: step, state: "done", time: times[step], isCurrent: false })),
      { status: CANCELLED, state: "current", time: times[CANCELLED], isCurrent: true },
    ];
  }
  const currentIndex = ORDER_STATUS_FLOW.indexOf(status);
  return ORDER_STATUS_FLOW.map((step, index) => {
    let state = "upcoming";
    if (index < currentIndex) state = "done";
    if (index === currentIndex) state = status === "delivered" ? "done" : "current";
    return { status: step, state, time: times[step], isCurrent: step === status };
  });
}
