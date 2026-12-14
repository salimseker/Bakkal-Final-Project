// Display helpers shared by the admin order list and detail.

const dateTimeFormatter = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });

/** ISO time → "14 Dec 2026, 09:41" in the admin's time zone. */
export function formatDateTime(iso) {
  return dateTimeFormatter.format(new Date(iso));
}

export const PAYMENT_LABELS = Object.freeze({
  cash: "Cash at the door",
  card: "Card at the door",
});

export function orderNumber(id) {
  return `#${id}`;
}
