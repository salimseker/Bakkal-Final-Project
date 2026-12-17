// Formatting and text summaries shared by the dashboard charts.

import { formatMoney } from "../../utils/money.js";

const KURUS_PER_LIRA = 100;
// Whole liras: the compact form ("₺3,4 B", B = bin) would read as "billion"
// in the English interface.
const axisMoneyFormatter = new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency: "TRY",
  maximumFractionDigits: 0,
});
// The API dates are Turkish calendar days ("2026-12-14"): read them as UTC
// midnight and format them in UTC, so the admin's time zone cannot shift the day.
const shortDayFormatter = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", timeZone: "UTC" });
const longDayFormatter = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

function toUtcDate(date) {
  return new Date(`${date}T00:00:00Z`);
}

/** "2026-12-14" → "Mon 14" (axis labels). */
export function formatShortDay(date) {
  return shortDayFormatter.format(toUtcDate(date));
}

/** "2026-12-14" → "Monday 14 December" (tooltips and summaries). */
export function formatLongDay(date) {
  return longDayFormatter.format(toUtcDate(date));
}

/** 340000 kuruş → "₺3.400", the label of the money axis. */
export function formatAxisMoney(kurus) {
  return axisMoneyFormatter.format(kurus / KURUS_PER_LIRA);
}

export function plural(count, word) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

/** One sentence about the revenue days, for everyone and for screen readers. */
export function summarizeRevenue(days) {
  const revenue = days.reduce((sum, day) => sum + day.revenue, 0);
  const orders = days.reduce((sum, day) => sum + day.orders, 0);
  const best = days.reduce((top, day) => (day.revenue > top.revenue ? day : top), days[0]);
  return `${formatMoney(revenue)} from ${plural(orders, "order")} in the last ${plural(days.length, "day")}. Best day: ${formatLongDay(best.date)} with ${formatMoney(best.revenue)}.`;
}

export function summarizeTopProducts(products) {
  const [first] = products;
  return `Best seller: ${first.name} with ${plural(first.unitsSold, "unit")} sold.`;
}

export function hasRevenue(days) {
  return days.some((day) => day.revenue > 0);
}
