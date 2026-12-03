// Joins class names and skips empty values.
// classNames("btn", isActive && "btn--active", undefined) → "btn btn--active"

export function classNames(...values) {
  return values.filter(Boolean).join(" ");
}
