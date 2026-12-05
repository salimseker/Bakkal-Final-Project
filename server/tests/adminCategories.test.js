import request from "supertest";
import { beforeAll, describe, expect, test } from "vitest";
import { addCategory, addProduct, createAdminFixture } from "./helpers/adminFixture.js";

let fixture;
let admin;
let customer;

const countCategories = () => fixture.db.prepare("SELECT COUNT(*) AS n FROM categories").get().n;

beforeAll(async () => {
  fixture = createAdminFixture();
  admin = await fixture.loginAdmin();
  customer = await fixture.loginCustomer();
});

describe("access control", () => {
  const routes = [
    ["post", "/api/admin/categories"],
    ["put", "/api/admin/categories/1"],
    ["delete", "/api/admin/categories/1"],
  ];

  test.each(routes)("%s %s: a customer gets 403 FORBIDDEN", async (method, path) => {
    const response = await customer[method](path).send({ name: "Sneaky" });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("FORBIDDEN");
  });

  test.each(routes)("%s %s: a visitor without login gets 401 UNAUTHORIZED", async (method, path) => {
    const response = await request(fixture.app)[method](path).send({ name: "Sneaky" });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  test("a customer cannot create a category (nothing is saved)", async () => {
    const before = countCategories();
    await customer.post("/api/admin/categories").send({ name: "Sneaky" }).expect(403);
    expect(countCategories()).toBe(before);
  });
});

describe("POST /api/admin/categories", () => {
  test("creates a category with a slug made from the name (201)", async () => {
    const response = await admin.post("/api/admin/categories").send({ name: "Dairy & Eggs", icon: "🥛" });

    expect(response.status).toBe(201);
    expect(response.body.data).toEqual({
      id: expect.any(Number),
      name: "Dairy & Eggs",
      slug: "dairy-eggs",
      icon: "🥛",
      productCount: 0,
    });
  });

  test("the icon is optional", async () => {
    const response = await admin.post("/api/admin/categories").send({ name: "No Icon" });

    expect(response.status).toBe(201);
    expect(response.body.data.icon).toBeNull();
  });

  test("an empty icon from a form is saved as no icon", async () => {
    const response = await admin.post("/api/admin/categories").send({ name: "Blank Icon", icon: "" });
    expect(response.body.data.icon).toBeNull();
  });

  test("Turkish letters become plain letters in the slug", async () => {
    const response = await admin.post("/api/admin/categories").send({ name: "Süt Ürünleri" });
    expect(response.body.data.slug).toBe("sut-urunleri");
  });

  test("the new category appears in the public list", async () => {
    await admin.post("/api/admin/categories").send({ name: "Public Check" });
    const list = await request(fixture.app).get("/api/categories");

    expect(list.body.data.map((category) => category.slug)).toContain("public-check");
  });

  test("the same name gives 409 CATEGORY_EXISTS and saves nothing", async () => {
    await admin.post("/api/admin/categories").send({ name: "Twice" }).expect(201);
    const before = countCategories();

    const response = await admin.post("/api/admin/categories").send({ name: "Twice" });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("CATEGORY_EXISTS");
    expect(countCategories()).toBe(before);
  });

  test("a different spelling of the same name is a duplicate too (same slug)", async () => {
    await admin.post("/api/admin/categories").send({ name: "Fruit & Veg" }).expect(201);

    const response = await admin.post("/api/admin/categories").send({ name: "FRUIT veg" });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("CATEGORY_EXISTS");
  });

  test.each([
    ["name missing", {}, "name"],
    ["name too short", { name: "a" }, "name"],
    ["name too long", { name: "n".repeat(41) }, "name"],
    ["name only symbols", { name: "!!!" }, "name"],
    ["name as number", { name: 42 }, "name"],
    ["icon too long", { name: "Long Icon", icon: "x".repeat(17) }, "icon"],
  ])("%s gives 400 on %s", async (label, body, field) => {
    const before = countCategories();
    const response = await admin.post("/api/admin/categories").send(body);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.details.map((detail) => detail.field)).toContain(field);
    expect(countCategories()).toBe(before);
  });
});

describe("PUT /api/admin/categories/:id", () => {
  test("renames the category and regenerates the slug", async () => {
    const created = await admin.post("/api/admin/categories").send({ name: "Old Name", icon: "🍎" });
    const { id } = created.body.data;

    const response = await admin.put(`/api/admin/categories/${id}`).send({ name: "New Name", icon: "🍐" });

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ id, name: "New Name", slug: "new-name", icon: "🍐", productCount: 0 });
  });

  test("keeps the product count of active products", async () => {
    const id = addCategory(fixture.db, "Counted");
    addProduct(fixture.db, id, { name: "Visible" });
    addProduct(fixture.db, id, { name: "Hidden", isActive: 0 });

    const response = await admin.put(`/api/admin/categories/${id}`).send({ name: "Counted Again" });

    expect(response.body.data.productCount).toBe(1);
  });

  test("an omitted icon is cleared (PUT replaces everything)", async () => {
    const created = await admin.post("/api/admin/categories").send({ name: "Clear Icon", icon: "🍎" });

    const response = await admin.put(`/api/admin/categories/${created.body.data.id}`).send({ name: "Clear Icon" });

    expect(response.body.data.icon).toBeNull();
  });

  test("saving the same name again is not a conflict", async () => {
    const created = await admin.post("/api/admin/categories").send({ name: "Same Again" });

    await admin.put(`/api/admin/categories/${created.body.data.id}`).send({ name: "Same Again" }).expect(200);
  });

  test("another category's name gives 409 CATEGORY_EXISTS and changes nothing", async () => {
    await admin.post("/api/admin/categories").send({ name: "Taken Name" });
    const created = await admin.post("/api/admin/categories").send({ name: "Wants Taken" });

    const response = await admin.put(`/api/admin/categories/${created.body.data.id}`).send({ name: "Taken Name" });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("CATEGORY_EXISTS");
    const list = await request(fixture.app).get("/api/categories");
    expect(list.body.data.map((category) => category.name)).toContain("Wants Taken");
  });

  test("a missing category gives 404", async () => {
    const response = await admin.put("/api/admin/categories/999999").send({ name: "Ghost" });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  test("invalid data gives 400, a bad id gives 400", async () => {
    const created = await admin.post("/api/admin/categories").send({ name: "Valid Put" });

    await admin.put(`/api/admin/categories/${created.body.data.id}`).send({ name: "x" }).expect(400);
    await admin.put("/api/admin/categories/abc").send({ name: "Valid Name" }).expect(400);
  });
});

describe("DELETE /api/admin/categories/:id", () => {
  test("deletes an empty category (204), then it is gone", async () => {
    const created = await admin.post("/api/admin/categories").send({ name: "Delete Me" });
    const { id } = created.body.data;

    const response = await admin.delete(`/api/admin/categories/${id}`);

    expect(response.status).toBe(204);
    expect(response.text).toBe("");
    await admin.delete(`/api/admin/categories/${id}`).expect(404);
  });

  test("a category with an active product gives 409 CATEGORY_NOT_EMPTY and stays", async () => {
    const id = addCategory(fixture.db, "Busy");
    addProduct(fixture.db, id, { name: "Inside" });

    const response = await admin.delete(`/api/admin/categories/${id}`);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("CATEGORY_NOT_EMPTY");
    expect(fixture.db.prepare("SELECT COUNT(*) AS n FROM categories WHERE id = ?").get(id).n).toBe(1);
  });

  test("hidden products count too: the category is still not empty", async () => {
    const id = addCategory(fixture.db, "Only Hidden");
    addProduct(fixture.db, id, { name: "Inside Hidden", isActive: 0 });

    const response = await admin.delete(`/api/admin/categories/${id}`);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("CATEGORY_NOT_EMPTY");
  });

  test("becomes deletable after its products are deleted", async () => {
    const id = addCategory(fixture.db, "Emptied");
    const productId = addProduct(fixture.db, id, { name: "Leaving" });

    await admin.delete(`/api/admin/categories/${id}`).expect(409);
    await admin.delete(`/api/admin/products/${productId}`).expect(204);
    await admin.delete(`/api/admin/categories/${id}`).expect(204);
  });

  test("a missing category gives 404, a bad id gives 400", async () => {
    await admin.delete("/api/admin/categories/999999").expect(404);
    await admin.delete("/api/admin/categories/abc").expect(400);
  });
});
