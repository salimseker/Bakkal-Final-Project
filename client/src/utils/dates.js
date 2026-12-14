// Date display for orders. The API sends ISO 8601 times in UTC ("...Z");
// they are shown in the visitor's time zone.

const dateTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const timeFormatter = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

function toDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "13 Dec 2026, 14:05"; an empty string for a missing or broken value. */
export function formatDateTime(value) {
  const date = toDate(value);
  return date ? dateTimeFormatter.format(date) : "";
}

/** "14:05" */
export function formatTime(value) {
  const date = toDate(value);
  return date ? timeFormatter.format(date) : "";
}
