import { afterEach, describe, expect, test, vi } from "vitest";
import { createCategory, deleteCategory, updateCategory } from "./categories.js";

function mockFetch(body, status = 200) {
  const fetchMock = vi.fn().mockResolvedValue(new Response(body ? JSON.stringify(body) : null, { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("admin categories API", () => {
  test("creates a category", async () => {
    const fetchMock = mockFetch({ data: { id: 9, name: "Frozen" } }, 201);

    const category = await createCategory({ name: "Frozen", icon: "🧊" });

    const [path, options] = fetchMock.mock.calls[0];
    expect(path).toBe("/api/admin/categories");
    expect(options.method).toBe("POST");
    expect(JSON.parse(options.body)).toEqual({ name: "Frozen", icon: "🧊" });
    expect(category).toEqual({ id: 9, name: "Frozen" });
  });

  test("replaces the name and the icon of a category", async () => {
    const fetchMock = mockFetch({ data: { id: 2, name: "Dairy" } });

    await updateCategory(2, { name: "Dairy", icon: "🥛" });

    const [path, options] = fetchMock.mock.calls[0];
    expect(path).toBe("/api/admin/categories/2");
    expect(options.method).toBe("PUT");
    expect(JSON.parse(options.body)).toEqual({ name: "Dairy", icon: "🥛" });
  });

  test("deletes a category", async () => {
    const fetchMock = mockFetch(null, 204);

    await expect(deleteCategory(2)).resolves.toBeUndefined();

    expect(fetchMock.mock.calls[0][0]).toBe("/api/admin/categories/2");
    expect(fetchMock.mock.calls[0][1].method).toBe("DELETE");
  });

  test("throws the API error for a category with products", async () => {
    mockFetch({ error: { code: "CATEGORY_NOT_EMPTY", message: "Still has products." } }, 409);

    await expect(deleteCategory(2)).rejects.toMatchObject({ status: 409, code: "CATEGORY_NOT_EMPTY" });
  });
});
