import { describe, expect, test } from "vitest";
import {
  formatAxisMoney,
  formatLongDay,
  formatShortDay,
  hasRevenue,
  summarizeRevenue,
  summarizeTopProducts,
} from "./chartFormat.js";

const DAYS = [
  { date: "2026-12-12", revenue: 0, orders: 0 },
  { date: "2026-12-13", revenue: 323820, orders: 3 },
  { date: "2026-12-14", revenue: 154370, orders: 4 },
];

describe("chart formatting", () => {
  test("formats API dates as the same calendar day", () => {
    expect(formatShortDay("2026-12-14")).toBe("Mon 14");
    expect(formatLongDay("2026-12-14")).toBe("Monday 14 December");
  });

  test("shows whole liras on the axis, without an abbreviation", () => {
    expect(formatAxisMoney(0)).toBe("₺0");
    expect(formatAxisMoney(85000)).toBe("₺850");
    // A compact "₺3,4 B" (bin) reads as "billion" in the English interface.
    expect(formatAxisMoney(340000)).toBe("₺3.400");
    expect(formatAxisMoney(1234599)).toBe("₺12.346");
  });

  test("sums up the revenue days in one sentence", () => {
    expect(summarizeRevenue(DAYS)).toBe(
      "₺4.781,90 from 7 orders in the last 3 days. Best day: Sunday 13 December with ₺3.238,20.",
    );
  });

  test("names the best seller", () => {
    expect(summarizeTopProducts([{ productId: 1, name: "Chocolate Wafer", unitsSold: 1 }])).toBe(
      "Best seller: Chocolate Wafer with 1 unit sold.",
    );
  });

  test("knows when there was no revenue at all", () => {
    expect(hasRevenue(DAYS)).toBe(true);
    expect(hasRevenue([DAYS[0]])).toBe(false);
  });
});
