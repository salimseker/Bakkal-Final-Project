import { afterEach, describe, expect, test, vi } from "vitest";
import { getRevenue, getStatsSummary, getTopProducts } from "./stats.js";

function mockFetch(body, status = 200) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("admin stats API", () => {
  test("loads the summary", async () => {
    const fetchMock = mockFetch({ data: { todayRevenue: 0 } });

    await expect(getStatsSummary()).resolves.toEqual({ data: { todayRevenue: 0 } });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/admin/stats/summary");
  });

  test("asks for revenue and top products of the chosen days", async () => {
    const fetchMock = mockFetch({ data: [] });

    await getRevenue({ days: 7 });
    await getTopProducts({ days: 7, limit: 5 });
    expect(fetchMock.mock.calls.map((call) => call[0])).toEqual([
      "/api/admin/stats/revenue?days=7",
      "/api/admin/stats/top-products?days=7&limit=5",
    ]);
  });

  test("throws the API error", async () => {
    mockFetch({ error: { code: "VALIDATION_ERROR", message: "Days must be 1–30." } }, 400);

    await expect(getRevenue({ days: 99 })).rejects.toMatchObject({ status: 400, code: "VALIDATION_ERROR" });
  });
});
