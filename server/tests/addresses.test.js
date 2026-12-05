import request from "supertest";
import { beforeEach, describe, expect, test } from "vitest";
import { createAdminFixture } from "./helpers/adminFixture.js";

let fixture;
let customer;
let other;
let admin;

const address = (overrides = {}) => ({
  title: "Home",
  city: "İstanbul",
  district: "Kadıköy",
  fullAddress: "Moda Cad. No: 12 D: 4",
  ...overrides,
});

const add = (agent, overrides) => agent.post("/api/addresses").send(address(overrides));
const list = async (agent) => (await agent.get("/api/addresses")).body.data;
const defaultsOf = (addresses) => addresses.filter((a) => a.isDefault).map((a) => a.title);

// A fresh database for every test: the rules depend on what the user already has.
beforeEach(async () => {
  fixture = createAdminFixture();
  customer = await fixture.loginCustomer();
  other = await fixture.loginOtherCustomer();
  admin = await fixture.loginAdmin();
});

describe("access control", () => {
  const routes = [
    ["get", "/api/addresses"],
    ["post", "/api/addresses"],
    ["put", "/api/addresses/1"],
    ["delete", "/api/addresses/1"],
  ];

  test.each(routes)("%s %s: a visitor without login gets 401", async (method, path) => {
    const response = await request(fixture.app)[method](path).send(address());

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  test.each(routes)("%s %s: an admin gets 403 (customers only)", async (method, path) => {
    const response = await admin[method](path).send(address());

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("FORBIDDEN");
  });
});

describe("GET /api/addresses", () => {
  test("starts empty", async () => {
    expect(await list(customer)).toEqual([]);
  });

  test("lists the default first, then the newest", async () => {
    await add(customer, { title: "A" });
    await add(customer, { title: "B" });
    await add(customer, { title: "C", isDefault: true });

    expect((await list(customer)).map((a) => a.title)).toEqual(["C", "B", "A"]);
  });

  test("shows only the caller's own addresses", async () => {
    await add(customer, { title: "Mine" });
    await add(other, { title: "Theirs" });

    expect((await list(customer)).map((a) => a.title)).toEqual(["Mine"]);
  });
});

describe("POST /api/addresses", () => {
  test("creates an address (201) and returns the Address object", async () => {
    const response = await add(customer);

    expect(response.status).toBe(201);
    expect(response.body.data).toEqual({
      id: expect.any(Number),
      title: "Home",
      city: "İstanbul",
      district: "Kadıköy",
      fullAddress: "Moda Cad. No: 12 D: 4",
      isDefault: true,
    });
  });

  test("the first address becomes the default even when isDefault is false", async () => {
    const response = await add(customer, { isDefault: false });
    expect(response.body.data.isDefault).toBe(true);
  });

  test("a later address is not the default unless asked", async () => {
    await add(customer, { title: "First" });
    const second = await add(customer, { title: "Second" });

    expect(second.body.data.isDefault).toBe(false);
    expect(defaultsOf(await list(customer))).toEqual(["First"]);
  });

  test("isDefault: true clears the old default", async () => {
    await add(customer, { title: "First" });
    const second = await add(customer, { title: "Second", isDefault: true });

    expect(second.body.data.isDefault).toBe(true);
    expect(defaultsOf(await list(customer))).toEqual(["Second"]);
  });

  test("the 6th address gives 409 ADDRESS_LIMIT and is not saved", async () => {
    for (let index = 1; index <= 5; index += 1) {
      await add(customer, { title: `Address ${index}` }).expect(201);
    }

    const response = await add(customer, { title: "Address 6" });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("ADDRESS_LIMIT");
    expect(await list(customer)).toHaveLength(5);
  });

  test("the limit is per user", async () => {
    for (let index = 1; index <= 5; index += 1) {
      await add(customer, { title: `Address ${index}` });
    }

    await add(other).expect(201);
  });

  test("deleting one makes room for another", async () => {
    const created = [];
    for (let index = 1; index <= 5; index += 1) {
      created.push((await add(customer, { title: `Address ${index}` })).body.data.id);
    }

    await customer.delete(`/api/addresses/${created[4]}`).expect(204);
    await add(customer, { title: "Replacement" }).expect(201);
  });

  test("trims text and ignores unknown fields such as userId", async () => {
    const response = await add(customer, { title: "  Work  ", userId: 999, id: 999 });

    expect(response.body.data.title).toBe("Work");
    expect(response.body.data.id).not.toBe(999);
    expect(await list(other)).toEqual([]);
  });

  test.each([
    ["title missing", { title: undefined }, "title"],
    ["title blank", { title: "   " }, "title"],
    ["title too long", { title: "t".repeat(31) }, "title"],
    ["city too short", { city: "A" }, "city"],
    ["city too long", { city: "c".repeat(41) }, "city"],
    ["district too short", { district: "K" }, "district"],
    ["district too long", { district: "d".repeat(41) }, "district"],
    ["address too short", { fullAddress: "Short" }, "fullAddress"],
    ["address too long", { fullAddress: "a".repeat(251) }, "fullAddress"],
    ["address missing", { fullAddress: undefined }, "fullAddress"],
    ["isDefault as text", { isDefault: "yes" }, "isDefault"],
  ])("%s gives 400 on %s", async (label, change, field) => {
    const response = await add(customer, change);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.details.map((detail) => detail.field)).toContain(field);
    expect(await list(customer)).toEqual([]);
  });
});

describe("PUT /api/addresses/:id", () => {
  test("replaces the fields (200)", async () => {
    const { id } = (await add(customer)).body.data;

    const response = await customer
      .put(`/api/addresses/${id}`)
      .send(address({ title: "Office", city: "Ankara", district: "Çankaya", fullAddress: "Atatürk Blv. No: 100" }));

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({
      id,
      title: "Office",
      city: "Ankara",
      district: "Çankaya",
      fullAddress: "Atatürk Blv. No: 100",
      isDefault: true,
    });
  });

  test("isDefault: true moves the default to this address", async () => {
    await add(customer, { title: "First" });
    const { id } = (await add(customer, { title: "Second" })).body.data;

    await customer.put(`/api/addresses/${id}`).send(address({ title: "Second", isDefault: true })).expect(200);

    expect(defaultsOf(await list(customer))).toEqual(["Second"]);
  });

  test("leaving isDefault out keeps the current default", async () => {
    const { id } = (await add(customer, { title: "First" })).body.data;
    await add(customer, { title: "Second" });

    await customer.put(`/api/addresses/${id}`).send(address({ title: "First renamed" })).expect(200);

    expect(defaultsOf(await list(customer))).toEqual(["First renamed"]);
  });

  test("isDefault: false on the default keeps it (a user always has a default)", async () => {
    const { id } = (await add(customer, { title: "Only" })).body.data;

    const response = await customer.put(`/api/addresses/${id}`).send(address({ title: "Only", isDefault: false }));

    expect(response.body.data.isDefault).toBe(true);
  });

  test("another user's address gives 404 and is not changed", async () => {
    const { id } = (await add(other, { title: "Theirs" })).body.data;

    const response = await customer.put(`/api/addresses/${id}`).send(address({ title: "Hijacked" }));

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
    expect((await list(other))[0].title).toBe("Theirs");
  });

  test("a missing address gives 404", async () => {
    await customer.put("/api/addresses/999999").send(address()).expect(404);
  });

  test("invalid data gives 400 and changes nothing", async () => {
    const { id } = (await add(customer)).body.data;

    await customer.put(`/api/addresses/${id}`).send(address({ fullAddress: "x" })).expect(400);

    expect((await list(customer))[0].fullAddress).toBe("Moda Cad. No: 12 D: 4");
  });

  test("a non-numeric id gives 400", async () => {
    await customer.put("/api/addresses/abc").send(address()).expect(400);
  });
});

describe("DELETE /api/addresses/:id", () => {
  test("deletes an address (204)", async () => {
    await add(customer, { title: "Keep" });
    const { id } = (await add(customer, { title: "Remove" })).body.data;

    const response = await customer.delete(`/api/addresses/${id}`);

    expect(response.status).toBe(204);
    expect((await list(customer)).map((a) => a.title)).toEqual(["Keep"]);
  });

  test("deleting the default makes the most recently created remaining address the default", async () => {
    const first = (await add(customer, { title: "Oldest" })).body.data;
    await add(customer, { title: "Middle" });
    await add(customer, { title: "Newest" });

    await customer.delete(`/api/addresses/${first.id}`).expect(204);

    expect(defaultsOf(await list(customer))).toEqual(["Newest"]);
  });

  test("deleting a non-default address keeps the default", async () => {
    await add(customer, { title: "Default" });
    const { id } = (await add(customer, { title: "Other" })).body.data;

    await customer.delete(`/api/addresses/${id}`).expect(204);

    expect(defaultsOf(await list(customer))).toEqual(["Default"]);
  });

  test("deleting the last address leaves none, and the next one is the default again", async () => {
    const { id } = (await add(customer)).body.data;
    await customer.delete(`/api/addresses/${id}`).expect(204);
    expect(await list(customer)).toEqual([]);

    const again = await add(customer, { title: "Fresh" });
    expect(again.body.data.isDefault).toBe(true);
  });

  test("another user's address gives 404 and stays", async () => {
    const { id } = (await add(other, { title: "Theirs" })).body.data;

    const response = await customer.delete(`/api/addresses/${id}`);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
    expect(await list(other)).toHaveLength(1);
  });

  test("a missing address gives 404, a bad id gives 400", async () => {
    await customer.delete("/api/addresses/999999").expect(404);
    await customer.delete("/api/addresses/abc").expect(400);
  });
});
