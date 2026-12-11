import request from "supertest";
import { beforeAll, describe, expect, test } from "vitest";
import { createApp } from "../src/app.js";
import { IN_MEMORY, createDatabase } from "../src/db/connection.js";
import { seedDatabase } from "../src/db/seed.js";

let db;
let app;

function addCategory(name, slug, icon = null) {
  return Number(
    db.prepare("INSERT INTO categories (name, slug, icon) VALUES (?, ?, ?)").run(name, slug, icon)
      .lastInsertRowid,
  );
}

function addProduct(categoryId, fields) {
  const row = {
    brand: null,
    unit: "piece",
    discountPrice: null,
    stock: 20,
    lowStockThreshold: 10,
    isActive: 1,
    createdAt: "2026-12-01T10:00:00.000Z",
    ...fields,
  };
  return Number(
    db
      .prepare(
        `INSERT INTO products
           (category_id, name, brand, unit, price, discount_price, stock, low_stock_threshold,
            is_active, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        categoryId,
        row.name,
        row.brand,
        row.unit,
        row.price,
        row.discountPrice,
        row.stock,
        row.lowStockThreshold,
        row.isActive,
        row.createdAt,
      ).lastInsertRowid,
  );
}

const ids = (response) => response.body.data.map((product) => product.id);
const names = (response) => response.body.data.map((product) => product.name);

let dairy;
let bakery;
let empty;
const product = {};

beforeAll(() => {
  db = createDatabase(IN_MEMORY);
  dairy = addCategory("Dairy & Eggs", "dairy-eggs", "🥛");
  bakery = addCategory("Bakery", "bakery", "🥖");
  empty = addCategory("Empty Shelf", "empty-shelf");

  product.milk = addProduct(dairy, {
    name: "Whole Milk 1 L",
    brand: "Sütaş",
    unit: "litre",
    price: 4990,
    discountPrice: 4250,
    stock: 34,
    createdAt: "2026-12-01T10:00:00.000Z",
  });
  product.yogurt = addProduct(dairy, {
    name: "Yogurt 500 g",
    brand: "Pınar",
    price: 3000,
    stock: 8, // at or under the threshold of 10 -> low
    createdAt: "2026-12-02T10:00:00.000Z",
  });
  product.cheese = addProduct(dairy, {
    name: "cheese 250 g",
    brand: "İçim",
    price: 7500,
    stock: 0,
    createdAt: "2026-12-03T10:00:00.000Z",
  });
  product.eggs = addProduct(dairy, {
    name: "Eggs 10 pack",
    price: 6000,
    stock: 10, // exactly the threshold -> low
    createdAt: "2026-12-04T10:00:00.000Z",
  });
  product.hidden = addProduct(dairy, {
    name: "Hidden Butter",
    price: 5000,
    isActive: 0,
    createdAt: "2026-12-05T10:00:00.000Z",
  });
  product.bread = addProduct(bakery, {
    name: "White Bread",
    brand: "Uno",
    price: 1000,
    discountPrice: 900,
    createdAt: "2026-12-06T10:00:00.000Z",
  });
  product.sale50 = addProduct(bakery, {
    name: "50% Off Simit",
    price: 2000,
    createdAt: "2026-12-07T10:00:00.000Z",
  });
  product.underscore = addProduct(bakery, {
    name: "Plain_Roll",
    price: 2500,
    createdAt: "2026-12-08T10:00:00.000Z",
  });

  app = createApp({ db, jwtSecret: "test-secret" });
});

describe("GET /api/categories", () => {
  test("lists categories by id with the number of active products", async () => {
    const response = await request(app).get("/api/categories");

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([
      { id: dairy, name: "Dairy & Eggs", slug: "dairy-eggs", icon: "🥛", productCount: 4 },
      { id: bakery, name: "Bakery", slug: "bakery", icon: "🥖", productCount: 3 },
      { id: empty, name: "Empty Shelf", slug: "empty-shelf", icon: null, productCount: 0 },
    ]);
  });

  test("needs no login", async () => {
    const response = await request(app).get("/api/categories");
    expect(response.status).toBe(200);
  });
});

describe("GET /api/products: response shape", () => {
  test("returns the Product object with computed fields and the envelope meta", async () => {
    const response = await request(app).get("/api/products?q=whole");

    expect(response.status).toBe(200);
    expect(response.body.meta).toEqual({ page: 1, limit: 12, total: 1, totalPages: 1 });
    expect(response.body.data[0]).toEqual({
      id: product.milk,
      name: "Whole Milk 1 L",
      brand: "Sütaş",
      barcode: null,
      description: null,
      imageUrl: null,
      unit: "litre",
      price: 4990,
      discountPrice: 4250,
      effectivePrice: 4250,
      stock: 34,
      lowStockThreshold: 10,
      stockStatus: "in_stock",
      isActive: true,
      category: { id: dairy, name: "Dairy & Eggs", slug: "dairy-eggs" },
      createdAt: "2026-12-01T10:00:00.000Z",
      updatedAt: expect.any(String),
    });
  });

  test("never lists inactive products", async () => {
    const response = await request(app).get("/api/products?limit=48");

    expect(response.body.meta.total).toBe(7);
    expect(ids(response)).not.toContain(product.hidden);
  });

  test("stockStatus: out at 0, low at or under the threshold, otherwise in_stock", async () => {
    const response = await request(app).get("/api/products?category=dairy-eggs&sort=name_asc");
    const status = Object.fromEntries(response.body.data.map((p) => [p.name, p.stockStatus]));

    expect(status).toEqual({
      "cheese 250 g": "out",
      "Eggs 10 pack": "low",
      "Whole Milk 1 L": "in_stock",
      "Yogurt 500 g": "low",
    });
  });
});

describe("GET /api/products: filters", () => {
  test("category: filters by slug", async () => {
    const response = await request(app).get("/api/products?category=bakery");

    expect(response.body.meta.total).toBe(3);
    expect(response.body.data.every((p) => p.category.slug === "bakery")).toBe(true);
  });

  test("category: an unknown slug gives an empty list, not an error", async () => {
    const response = await request(app).get("/api/products?category=no-such-category");

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
    expect(response.body.meta).toEqual({ page: 1, limit: 12, total: 0, totalPages: 0 });
  });

  test("q: searches name case-insensitively", async () => {
    const response = await request(app).get("/api/products?q=YOGURT");
    expect(ids(response)).toEqual([product.yogurt]);
  });

  test("q: searches the brand too", async () => {
    const response = await request(app).get("/api/products?q=uno");
    expect(ids(response)).toEqual([product.bread]);
  });

  test("q: folds Turkish letters (İ and Ş, Ü)", async () => {
    expect(ids(await request(app).get("/api/products?q=İÇİM"))).toEqual([product.cheese]);
    expect(ids(await request(app).get("/api/products?q=SÜTAŞ"))).toEqual([product.milk]);
  });

  test("q: capital I finds a name written with a normal i (and the other way round)", async () => {
    expect(ids(await request(app).get("/api/products?q=WHITE"))).toEqual([product.bread]);
    expect(ids(await request(app).get("/api/products?q=uno"))).toEqual([product.bread]);
    expect(ids(await request(app).get("/api/products?q=UNO"))).toEqual([product.bread]);
  });

  test("q: % and _ are searched literally, not as wildcards", async () => {
    expect(ids(await request(app).get("/api/products?q=%25"))).toEqual([product.sale50]);
    expect(ids(await request(app).get("/api/products?q=pla_n"))).toEqual([]);
    expect(ids(await request(app).get("/api/products?q=_"))).toEqual([product.underscore]);
  });

  test("q: a quote in the search text is just text (no SQL injection)", async () => {
    const response = await request(app).get("/api/products?q=" + encodeURIComponent("' OR 1=1 --"));

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
  });

  test("q: a blank value is treated as no search", async () => {
    const response = await request(app).get("/api/products?q=%20%20&category=");
    expect(response.body.meta.total).toBe(7);
  });

  test("onSale=true: only products with a discount price", async () => {
    const response = await request(app).get("/api/products?onSale=true");
    expect(ids(response)).toEqual([product.bread, product.milk]);
  });

  test("onSale=false does not filter", async () => {
    const response = await request(app).get("/api/products?onSale=false");
    expect(response.body.meta.total).toBe(7);
  });

  test("inStock=true: only products with stock above 0", async () => {
    const response = await request(app).get("/api/products?inStock=true&limit=48");

    expect(response.body.meta.total).toBe(6);
    expect(ids(response)).not.toContain(product.cheese);
  });

  test("minPrice and maxPrice compare with the effective price", async () => {
    // Milk costs 4990 but 4250 on sale, so it belongs to 4000-4500; bread (900) does not.
    const response = await request(app).get("/api/products?minPrice=4000&maxPrice=4500");
    expect(ids(response)).toEqual([product.milk]);
  });

  test("minPrice and maxPrice are inclusive", async () => {
    const response = await request(app).get("/api/products?minPrice=2000&maxPrice=3000&sort=price_asc");
    expect(ids(response)).toEqual([product.sale50, product.underscore, product.yogurt]);
  });

  test("minPrice above maxPrice gives an empty list", async () => {
    const response = await request(app).get("/api/products?minPrice=5000&maxPrice=1000");
    expect(response.body.data).toEqual([]);
  });

  test("filters combine", async () => {
    const response = await request(app).get(
      "/api/products?category=dairy-eggs&inStock=true&onSale=true",
    );
    expect(ids(response)).toEqual([product.milk]);
  });
});

describe("GET /api/products: sorting", () => {
  test("newest (default): latest created first", async () => {
    const response = await request(app).get("/api/products?category=bakery");
    expect(ids(response)).toEqual([product.underscore, product.sale50, product.bread]);
    expect(ids(await request(app).get("/api/products?category=bakery&sort=newest"))).toEqual(ids(response));
  });

  test("price_asc and price_desc use the effective price", async () => {
    const ascending = await request(app).get("/api/products?sort=price_asc&limit=48");
    const descending = await request(app).get("/api/products?sort=price_desc&limit=48");

    expect(ascending.body.data.map((p) => p.effectivePrice)).toEqual([
      900, 2000, 2500, 3000, 4250, 6000, 7500,
    ]);
    expect(descending.body.data.map((p) => p.effectivePrice)).toEqual([
      7500, 6000, 4250, 3000, 2500, 2000, 900,
    ]);
  });

  test("name_asc ignores upper and lower case", async () => {
    const response = await request(app).get("/api/products?sort=name_asc&category=dairy-eggs");
    expect(names(response)).toEqual(["cheese 250 g", "Eggs 10 pack", "Whole Milk 1 L", "Yogurt 500 g"]);
  });

  test("equal prices keep a stable order by id", async () => {
    const tie = addProduct(bakery, { name: "Twin Roll", price: 2500, isActive: 0 });
    db.prepare("UPDATE products SET is_active = 1 WHERE id = ?").run(tie);

    const response = await request(app).get("/api/products?category=bakery&sort=price_asc");
    expect(ids(response).slice(-2)).toEqual([product.underscore, tie]);

    db.prepare("DELETE FROM products WHERE id = ?").run(tie);
  });
});

describe("GET /api/products: pagination", () => {
  test("splits the result into pages and fills meta", async () => {
    const first = await request(app).get("/api/products?limit=3&page=1&sort=price_asc");
    const second = await request(app).get("/api/products?limit=3&page=2&sort=price_asc");
    const third = await request(app).get("/api/products?limit=3&page=3&sort=price_asc");

    expect(first.body.meta).toEqual({ page: 1, limit: 3, total: 7, totalPages: 3 });
    expect(first.body.data).toHaveLength(3);
    expect(second.body.data).toHaveLength(3);
    expect(third.body.data).toHaveLength(1);
    expect(new Set([...ids(first), ...ids(second), ...ids(third)]).size).toBe(7);
  });

  test("a page past the end is an empty list with the real totals", async () => {
    const response = await request(app).get("/api/products?limit=3&page=99");

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
    expect(response.body.meta).toEqual({ page: 99, limit: 3, total: 7, totalPages: 3 });
  });

  test("limit 48 is allowed", async () => {
    const response = await request(app).get("/api/products?limit=48");
    expect(response.body.meta.limit).toBe(48);
  });
});

describe("GET /api/products: invalid query", () => {
  test.each([
    ["page=0", "page"],
    ["page=-1", "page"],
    ["page=abc", "page"],
    ["page=1.5", "page"],
    ["limit=0", "limit"],
    ["limit=49", "limit"],
    ["sort=cheapest", "sort"],
    ["onSale=yes", "onSale"],
    ["inStock=1", "inStock"],
    ["minPrice=-5", "minPrice"],
    ["maxPrice=abc", "maxPrice"],
    [`q=${"a".repeat(51)}`, "q"],
  ])("%s gives 400 VALIDATION_ERROR on %s", async (queryString, field) => {
    const response = await request(app).get(`/api/products?${queryString}`);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.details.map((detail) => detail.field)).toContain(field);
  });
});

describe("GET /api/products/:id", () => {
  test("returns the product with its related products of the same category", async () => {
    const response = await request(app).get(`/api/products/${product.milk}`);

    expect(response.status).toBe(200);
    expect(response.body.data.id).toBe(product.milk);
    expect(response.body.data.category.slug).toBe("dairy-eggs");
    expect(ids({ body: { data: response.body.data.related } }).sort()).toEqual(
      [product.yogurt, product.cheese, product.eggs].sort(),
    );
  });

  test("related never contains the product itself, inactive products or other categories", async () => {
    const response = await request(app).get(`/api/products/${product.milk}`);
    const relatedIds = response.body.data.related.map((p) => p.id);

    expect(relatedIds).not.toContain(product.milk);
    expect(relatedIds).not.toContain(product.hidden);
    expect(relatedIds).not.toContain(product.bread);
  });

  test("related has at most 4 products", async () => {
    const crowded = addCategory("Crowded", "crowded");
    const first = addProduct(crowded, { name: "Item 0", price: 100 });
    for (let index = 1; index <= 6; index += 1) {
      addProduct(crowded, { name: `Item ${index}`, price: 100 });
    }

    const response = await request(app).get(`/api/products/${first}`);
    expect(response.body.data.related).toHaveLength(4);
  });

  test("related is an empty list when the category has no other product", async () => {
    const lonely = addCategory("Lonely", "lonely");
    const only = addProduct(lonely, { name: "Only One", price: 100 });

    const response = await request(app).get(`/api/products/${only}`);
    expect(response.body.data.related).toEqual([]);
  });

  test("an inactive product is 404 NOT_FOUND", async () => {
    const response = await request(app).get(`/api/products/${product.hidden}`);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  test("a missing product is 404 NOT_FOUND", async () => {
    const response = await request(app).get("/api/products/999999");

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  test.each(["abc", "0", "-3", "1.5"])("id %s is 400 VALIDATION_ERROR", async (id) => {
    const response = await request(app).get(`/api/products/${id}`);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("catalog on the demo seed data", () => {
  test("shows the 60 visible products of the seed and hides the 2 inactive ones", async () => {
    const seeded = createDatabase(IN_MEMORY);
    seedDatabase(seeded, new Date(), { bcryptCost: 4 });
    const seededApp = createApp({ db: seeded, jwtSecret: "test-secret" });

    const products = await request(seededApp).get("/api/products?limit=48&page=2");
    const categories = await request(seededApp).get("/api/categories");

    expect(products.body.meta.total).toBe(60);
    expect(categories.body.data).toHaveLength(8);
    expect(categories.body.data.reduce((sum, category) => sum + category.productCount, 0)).toBe(60);
  });
});
