import request from "supertest";
import { beforeAll, describe, expect, test } from "vitest";
import { addCategory, addProduct, createAdminFixture } from "./helpers/adminFixture.js";

let fixture;
let customer;
let other;
let admin;
const product = {};

const favoriteIds = async (agent) => {
  const response = await agent.get("/api/favorites");
  return response.body.data.map((p) => p.id);
};

beforeAll(async () => {
  fixture = createAdminFixture();
  customer = await fixture.loginCustomer();
  other = await fixture.loginOtherCustomer();
  admin = await fixture.loginAdmin();
  const category = addCategory(fixture.db, "Favorite Tests");

  product.first = addProduct(fixture.db, category, { name: "First" });
  product.second = addProduct(fixture.db, category, { name: "Second" });
  product.third = addProduct(fixture.db, category, { name: "Third" });
  product.hidden = addProduct(fixture.db, category, { name: "Hidden", isActive: 0 });
});

describe("access control", () => {
  const routes = [
    ["get", "/api/favorites"],
    ["put", "/api/favorites/1"],
    ["delete", "/api/favorites/1"],
  ];

  test.each(routes)("%s %s: a visitor without login gets 401", async (method, path) => {
    const response = await request(fixture.app)[method](path);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  test.each(routes)("%s %s: an admin gets 403 (customers only)", async (method, path) => {
    const response = await admin[method](path);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("FORBIDDEN");
  });
});

describe("favorites", () => {
  test("starts empty", async () => {
    const response = await customer.get("/api/favorites");

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
  });

  test("PUT adds a favorite (204) and GET lists the Product object", async () => {
    await customer.put(`/api/favorites/${product.first}`).expect(204);

    const response = await customer.get("/api/favorites");
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({
      id: product.first,
      name: "First",
      effectivePrice: 1000,
      stockStatus: "in_stock",
      category: { name: "Favorite Tests" },
    });
  });

  test("PUT is idempotent: adding twice keeps one favorite", async () => {
    await customer.put(`/api/favorites/${product.second}`).expect(204);
    await customer.put(`/api/favorites/${product.second}`).expect(204);

    const ids = await favoriteIds(customer);
    expect(ids.filter((id) => id === product.second)).toHaveLength(1);
  });

  test("lists the newest favorite first", async () => {
    // The first and second favorites exist from the tests above; add a third.
    await customer.put(`/api/favorites/${product.third}`).expect(204);

    expect(await favoriteIds(customer)).toEqual([product.third, product.second, product.first]);
  });

  test("DELETE removes a favorite (204)", async () => {
    await customer.delete(`/api/favorites/${product.second}`).expect(204);

    expect(await favoriteIds(customer)).toEqual([product.third, product.first]);
  });

  test("DELETE is idempotent: removing one that is not there is still 204", async () => {
    await customer.delete(`/api/favorites/${product.second}`).expect(204);
    await customer.delete("/api/favorites/999999").expect(204);
  });

  test("every customer has their own list", async () => {
    expect(await favoriteIds(other)).toEqual([]);

    await other.put(`/api/favorites/${product.first}`).expect(204);
    await other.delete(`/api/favorites/${product.third}`).expect(204); // not theirs: nothing happens

    expect(await favoriteIds(other)).toEqual([product.first]);
    expect(await favoriteIds(customer)).toEqual([product.third, product.first]);
  });

  test("PUT for a product that does not exist gives 404", async () => {
    const response = await customer.put("/api/favorites/999999");

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  test("PUT for a hidden product gives 404", async () => {
    await customer.put(`/api/favorites/${product.hidden}`).expect(404);
  });

  test("a favorite that becomes hidden disappears from the list, and returns when shown again", async () => {
    fixture.db.prepare("UPDATE products SET is_active = 0 WHERE id = ?").run(product.first);
    expect(await favoriteIds(customer)).toEqual([product.third]);

    fixture.db.prepare("UPDATE products SET is_active = 1 WHERE id = ?").run(product.first);
    expect(await favoriteIds(customer)).toEqual([product.third, product.first]);
  });

  test.each(["abc", "0", "-1", "1.5"])("product id %s gives 400 VALIDATION_ERROR", async (id) => {
    const response = await customer.put(`/api/favorites/${id}`);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});
