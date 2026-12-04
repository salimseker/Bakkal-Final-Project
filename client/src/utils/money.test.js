import { describe, expect, test } from "vitest";
import { formatMoney, kurusToLira, liraToKurus } from "./money.js";

describe("formatMoney", () => {
  test("formats kuruş as Turkish lira", () => {
    expect(formatMoney(4250)).toBe("₺42,50");
    expect(formatMoney(29126)).toBe("₺291,26");
  });

  test("uses thousands separators", () => {
    expect(formatMoney(123456789)).toBe("₺1.234.567,89");
  });

  test("formats zero and whole lira amounts with two decimals", () => {
    expect(formatMoney(0)).toBe("₺0,00");
    expect(formatMoney(15000)).toBe("₺150,00");
  });

  test("treats a missing value as zero", () => {
    expect(formatMoney(undefined)).toBe("₺0,00");
    expect(formatMoney(Number.NaN)).toBe("₺0,00");
  });
});

describe("lira conversion", () => {
  test("converts lira to integer kuruş", () => {
    expect(liraToKurus("42.5")).toBe(4250);
    expect(liraToKurus(0.1 + 0.2)).toBe(30);
  });

  test("returns null for empty or invalid input", () => {
    expect(liraToKurus("")).toBeNull();
    expect(liraToKurus(null)).toBeNull();
    expect(liraToKurus("abc")).toBeNull();
    expect(liraToKurus("-5")).toBeNull();
  });

  test("converts kuruş to lira", () => {
    expect(kurusToLira(4250)).toBe(42.5);
  });
});
