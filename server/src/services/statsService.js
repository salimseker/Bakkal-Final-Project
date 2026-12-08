// Dashboard statistics. A "day" is a day in Turkey (UTC+3, no daylight saving), while the
// database stores UTC: 22:30 UTC on Monday already belongs to Tuesday.

const TURKEY_OFFSET_HOURS = 3;
const TURKEY_OFFSET_MS = TURKEY_OFFSET_HOURS * 60 * 60 * 1000;
const SQL_OFFSET = `+${TURKEY_OFFSET_HOURS} hours`;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The last `days` days ending with today.
 * @returns {{ dates: string[], from: string, to: string }} the Turkish calendar dates, oldest
 *          first, and the matching UTC time range [from, to)
 */
export function dayRange(days, now = new Date()) {
  // Midnight of today's Turkish date, written as if it were UTC.
  const today = Math.floor((now.getTime() + TURKEY_OFFSET_MS) / DAY_MS) * DAY_MS;
  const first = today - (days - 1) * DAY_MS;

  return {
    dates: Array.from({ length: days }, (_, index) => new Date(first + index * DAY_MS).toISOString().slice(0, 10)),
    from: new Date(first - TURKEY_OFFSET_MS).toISOString(),
    to: new Date(today + DAY_MS - TURKEY_OFFSET_MS).toISOString(),
  };
}

export function createStatsService({ statsRepo }) {
  return {
    summary() {
      const { from, to } = dayRange(1);
      const today = statsRepo.sales(from, to);
      return {
        todayRevenue: today.revenue,
        todayOrders: today.orders,
        waitingOrders: statsRepo.countWaitingOrders(),
        lowStockProducts: statsRepo.countLowStockProducts(),
      };
    },

    /** One entry per day, oldest first; days without orders are 0. */
    revenue(days) {
      const { dates, from, to } = dayRange(days);
      const rows = statsRepo.salesPerDay(from, to, SQL_OFFSET);
      const byDay = new Map(rows.map((row) => [row.day, row]));

      return dates.map((date) => ({
        date,
        revenue: byDay.get(date)?.revenue ?? 0,
        orders: byDay.get(date)?.orders ?? 0,
      }));
    },

    topProducts({ days, limit }) {
      const { from, to } = dayRange(days);
      return statsRepo.topProducts(from, to, limit);
    },
  };
}
