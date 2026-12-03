import express from "express";
import request from "supertest";
import { afterEach, describe, expect, test, vi } from "vitest";
import { z } from "zod";
import { errorHandler } from "../src/middleware/errorHandler.js";
import { notFound } from "../src/middleware/notFound.js";
import { validate } from "../src/middleware/validate.js";
import { ApiError } from "../src/utils/ApiError.js";

// A tiny app that exercises the middleware the same way the real routes will.
const bodySchema = z.object({
  name: z.string({ error: "Name is required." }).trim().min(2, "Name must be at least 2 characters."),
  age: z.number({ error: "Age must be a number." }).int("Age must be a whole number."),
});

const querySchema = z.object({
  page: z.coerce.number().int().min(1, "Page must be 1 or more.").default(1),
});

const paramsSchema = z.object({
  id: z.coerce.number().int().positive("Id must be a positive number."),
});

const itemsSchema = z.object({
  items: z.array(z.object({ quantity: z.number().int().min(1, "Quantity must be 1 or more.") })),
});

function buildApp() {
  const app = express();
  app.use(express.json());

  app.get("/throws-api-error", () => {
    throw new ApiError(409, "EMAIL_TAKEN", "This email is already registered.");
  });
  app.get("/throws-with-details", () => {
    throw new ApiError(409, "OUT_OF_STOCK", "Not enough stock.", [{ productId: 1, available: 0 }]);
  });
  app.get("/throws-unknown", () => {
    throw new Error("database password is hunter2");
  });
  app.get("/rejects-async", async () => {
    throw new ApiError(403, "FORBIDDEN", "Nope.");
  });
  app.post("/body", validate({ body: bodySchema }), (req, res) => {
    res.json({ data: req.validated.body });
  });
  app.post("/items", validate({ body: itemsSchema }), (req, res) => {
    res.json({ data: req.validated.body });
  });
  app.get("/list", validate({ query: querySchema }), (req, res) => {
    res.json({ data: req.validated.query });
  });
  app.get("/things/:id", validate({ params: paramsSchema }), (req, res) => {
    res.json({ data: req.validated.params });
  });

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

const app = buildApp();

afterEach(() => {
  vi.restoreAllMocks();
});

describe("error handler", () => {
  test("turns an ApiError into the error envelope", async () => {
    const response = await request(app).get("/throws-api-error");

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: { code: "EMAIL_TAKEN", message: "This email is already registered." },
    });
  });

  test("includes details only when the error has them", async () => {
    const response = await request(app).get("/throws-with-details");

    expect(response.status).toBe(409);
    expect(response.body.error.details).toEqual([{ productId: 1, available: 0 }]);
  });

  test("answers an unexpected error with a generic 500 and no stack trace", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await request(app).get("/throws-unknown");

    expect(response.status).toBe(500);
    expect(response.body.error.code).toBe("INTERNAL_ERROR");
    expect(JSON.stringify(response.body)).not.toMatch(/hunter2|stack|\.js/);
    expect(logged).toHaveBeenCalledOnce();
  });

  test("handles errors thrown by async handlers", async () => {
    const response = await request(app).get("/rejects-async");

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("FORBIDDEN");
  });

  test("answers a malformed JSON body with 400 INVALID_JSON", async () => {
    const response = await request(app)
      .post("/body")
      .set("Content-Type", "application/json")
      .send("{ broken");

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("INVALID_JSON");
  });

  test("answers an unknown route with a JSON 404", async () => {
    const response = await request(app).get("/nothing-here");

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });
});

describe("validate middleware", () => {
  test("passes the cleaned body to the handler and drops unknown fields", async () => {
    const response = await request(app)
      .post("/body")
      .send({ name: "  Ayşe  ", age: 30, role: "admin" });

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ name: "Ayşe", age: 30 });
  });

  test("reports every invalid field, not only the first", async () => {
    const response = await request(app).post("/body").send({ name: "A", age: 1.5 });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.details).toEqual([
      { field: "name", message: "Name must be at least 2 characters." },
      { field: "age", message: "Age must be a whole number." },
    ]);
  });

  test("treats a missing body as empty fields instead of crashing", async () => {
    const response = await request(app).post("/body");

    expect(response.status).toBe(400);
    const fields = response.body.error.details.map((d) => d.field);
    expect(fields).toEqual(["name", "age"]);
  });

  test("reports the path of nested fields", async () => {
    const response = await request(app).post("/items").send({ items: [{ quantity: 2 }, { quantity: 0 }] });

    expect(response.status).toBe(400);
    expect(response.body.error.details).toEqual([
      { field: "items.1.quantity", message: "Quantity must be 1 or more." },
    ]);
  });

  test("validates and converts query strings, applying defaults", async () => {
    const withPage = await request(app).get("/list?page=3");
    expect(withPage.body.data).toEqual({ page: 3 });

    const withoutPage = await request(app).get("/list");
    expect(withoutPage.body.data).toEqual({ page: 1 });

    const invalid = await request(app).get("/list?page=0");
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.details[0].field).toBe("page");
  });

  test("validates route params", async () => {
    const valid = await request(app).get("/things/7");
    expect(valid.body.data).toEqual({ id: 7 });

    const invalid = await request(app).get("/things/abc");
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe("VALIDATION_ERROR");
    expect(invalid.body.error.details[0].field).toBe("id");
  });
});
