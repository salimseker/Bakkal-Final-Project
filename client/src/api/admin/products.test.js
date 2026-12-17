import { afterEach, describe, expect, test, vi } from "vitest";
import {
  createAdminProduct,
  deleteAdminProduct,
  getAdminProduct,
  listAdminProducts,
  replaceAdminProduct,
  updateAdminProduct,
} from "./products.js";

// A new Response for every call: a body can only be read once.
function mockFetch(body, status = 200) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("listAdminProducts", () => {
  test("sends the filters as query parameters and returns the envelope", async () => {
    const envelope = { data: [{ id: 1 }], meta: { page: 1, limit: 20, total: 1, totalPages: 1 } };
    const fetchMock = mockFetch(envelope);

    const result = await listAdminProducts({
      q: "süt",
      category: 2,
      stock: "low",
      active: "false",
      page: 3,
      limit: 20,
    });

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

describe("product create, replace and load", () => {
  test("creates and replaces with the whole body", async () => {
    const fetchMock = mockFetch({ data: { id: 5 } }, 201);

    await createAdminProduct({ name: "Ayran" });
    await replaceAdminProduct(5, { name: "Ayran 1 L" });

    expect(fetchMock.mock.calls[0][0]).toBe("/api/admin/products");
    expect(fetchMock.mock.calls[0][1].method).toBe("POST");
    expect(fetchMock.mock.calls[1][0]).toBe("/api/admin/products/5");
    expect(fetchMock.mock.calls[1][1].method).toBe("PUT");
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ name: "Ayran 1 L" });
  });

  test("loads one product, hidden ones included, from the admin endpoint", async () => {
    const fetchMock = mockFetch({ data: { id: 5, name: "Ayran", isActive: false } });

    await expect(getAdminProduct(5)).resolves.toEqual({ id: 5, name: "Ayran", isActive: false });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/admin/products/5");
  });

  test("throws NOT_FOUND for an unknown product", async () => {
    mockFetch({ error: { code: "NOT_FOUND", message: "Product not found." } }, 404);

    await expect(getAdminProduct(999)).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });
  });
});

describe("deleteAdminProduct", () => {
  test("sends DELETE and throws PRODUCT_HAS_ORDERS", async () => {
    const fetchMock = mockFetch({ error: { code: "PRODUCT_HAS_ORDERS", message: "In orders." } }, 409);

    await expect(deleteAdminProduct(4)).rejects.toMatchObject({ code: "PRODUCT_HAS_ORDERS" });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/admin/products/4");
    expect(fetchMock.mock.calls[0][1].method).toBe("DELETE");
  });
});
