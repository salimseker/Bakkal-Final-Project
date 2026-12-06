import { afterEach, describe, expect, test, vi } from "vitest";
import { listAdminProducts, toQueryString, updateAdminProduct } from "./products.js";

function mockFetch(body, status = 200) {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("toQueryString", () => {
  test("keeps only the filters that are set", () => {
    expect(toQueryString({ q: "milk", category: "", stock: undefined, page: 2, active: null })).toBe("?q=milk&page=2");
  });

  test("returns an empty string when nothing is set", () => {
    expect(toQueryString({ q: "", page: undefined })).toBe("");
  });
});

describe("listAdminProducts", () => {
  test("sends the filters as query parameters and returns the envelope", async () => {
    const envelope = { data: [{ id: 1 }], meta: { page: 1, limit: 20, total: 1, totalPages: 1 } };
    const fetchMock = mockFetch(envelope);

    const result = await listAdminProducts({ q: "süt", category: 2, stock: "low", active: "false", page: 3, limit: 20 });

    expect(fetchMock.mock.calls[0][0]).toBe(
      "/api/admin/products?q=s%C3%BCt&category=2&stock=low&active=false&page=3&limit=20",
    );
    expect(result).toEqual(envelope);
  });
});

describe("updateAdminProduct", () => {
  test("patches the product and returns it", async () => {
    const fetchMock = mockFetch({ data: { id: 7, stock: 40 } });

    const product = await updateAdminProduct(7, { stock: 40 });

    const [path, options] = fetchMock.mock.calls[0];
    expect(path).toBe("/api/admin/products/7");
    expect(options.method).toBe("PATCH");
    expect(JSON.parse(options.body)).toEqual({ stock: 40 });
    expect(product).toEqual({ id: 7, stock: 40 });
  });

  test("throws the API error", async () => {
    mockFetch({ error: { code: "NOT_FOUND", message: "Product not found." } }, 404);

    await expect(updateAdminProduct(99, { isActive: false })).rejects.toMatchObject({
      status: 404,
      code: "NOT_FOUND",
    });
  });
});
