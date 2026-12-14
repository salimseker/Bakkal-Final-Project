import { afterEach, describe, expect, test, vi } from "vitest";
import { getAdminOrder, listAdminOrders } from "./orders.js";

function mockFetch(body, status = 200) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("admin orders API", () => {
  test("lists orders with only the filters that are set", async () => {
    const fetchMock = mockFetch({ data: [], meta: { page: 2 } });

    await expect(listAdminOrders({ status: "received", q: "", page: 2, limit: 20 })).resolves.toEqual({
      data: [],
      meta: { page: 2 },
    });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/admin/orders?status=received&page=2&limit=20");
  });

  test("loads one order and throws 404", async () => {
    const fetchMock = mockFetch({ error: { code: "NOT_FOUND", message: "Order not found." } }, 404);

    await expect(getAdminOrder(1042)).rejects.toMatchObject({ status: 404 });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/admin/orders/1042");
  });
});
