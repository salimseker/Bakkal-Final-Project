// Number of grid columns that spreads `count` items evenly over the fewest
// rows, using at most `max` columns. 9 items with max 8 give 5 columns (5 + 4)
// instead of 8 + 1, so no item is left alone on the last row.
export function balancedColumns(count, max) {
  if (count <= 0) return max;
  const rows = Math.ceil(count / max);
  return Math.ceil(count / rows);
}
