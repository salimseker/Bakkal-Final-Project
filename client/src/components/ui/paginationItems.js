// Which page buttons to show: always the first and last page, the current page
// with `siblingCount` neighbours on each side, and an ellipsis for gaps.
//   getPaginationItems(6, 12) → [1, "start-ellipsis", 5, 6, 7, "end-ellipsis", 12]

export const START_ELLIPSIS = "start-ellipsis";
export const END_ELLIPSIS = "end-ellipsis";

function range(from, to) {
  return from > to ? [] : Array.from({ length: to - from + 1 }, (_, index) => from + index);
}

export function getPaginationItems(page, totalPages, siblingCount = 1) {
  if (totalPages <= 1) return [1];

  const current = Math.min(Math.max(page, 1), totalPages);
  const start = Math.max(2, current - siblingCount);
  const end = Math.min(totalPages - 1, current + siblingCount);

  // A gap of exactly one page shows that page instead of an ellipsis.
  const left = start > 3 ? [START_ELLIPSIS] : range(2, start - 1);
  const right = end < totalPages - 2 ? [END_ELLIPSIS] : range(end + 1, totalPages - 1);

  return [1, ...left, ...range(start, end), ...right, totalPages];
}
