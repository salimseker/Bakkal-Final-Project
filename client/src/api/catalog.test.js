import { afterEach, describe, expect, test, vi } from "vitest";
import { getProduct, listCategories, listProducts, toQueryString } from "./catalog.js";

function mockJson(body, status = 200) {
  return vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("toQueryString", () => {
  test("skips empty values and false flags", () => {
    expect(toQueryString({ q: "milk", category: "", onSale: false, inStock: true, minPrice: null, page: 2 })).toBe(
      "?q=milk&inStock=true&page=2",
    );
    expect(toQueryString({})).toBe("");
  });
});

describe("catalog api", () => {
  test("listProducts calls /api/products with the query and returns the envelope", async () => {
    const envelope = { data: [{ id: 1 }], meta: { page: 1, limit: 12, total: 1, totalPages: 1 } };
    const fetchMock = mockJson(envelope);

    const result = await listProducts({ q: "süt", minPrice: 2000 });

    expect(fetchMock.mock.calls[0][0]).toBe("/api/products?q=s%C3%BCt&minPrice=2000");
    expect(result).toEqual(envelope);
  });

  test("listCategories returns the envelope", async () => {
    mockJson({ data: [{ id: 2, slug: "dairy-eggs" }] });

    expect(await listCategories()).toEqual({ data: [{ id: 2, slug: "dairy-eggs" }] });
  });

  test("getProduct returns the product and throws on 404", async () => {
    mockJson({ data: { id: 17, related: [] } });
    expect(await getProduct(17)).toEqual({ id: 17, related: [] });

    vi.restoreAllMocks();
    mockJson({ error: { code: "NOT_FOUND", message: "Product not found." } }, 404);
    await expect(getProduct(99)).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });
  });
});
