// Security headers, CORS, the body size limit and serving the built client in production.

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { createApp } from "../src/app.js";
import { IN_MEMORY, createDatabase } from "../src/db/connection.js";

const CLIENT_ORIGIN = "http://localhost:5173";
const INDEX_HTML = "<!doctype html><title>Bakkal shop</title>";

function buildApp(overrides = {}) {
  return createApp({
    db: createDatabase(IN_MEMORY),
    jwtSecret: "test-secret",
    clientOrigin: CLIENT_ORIGIN,
    ...overrides,
  });
}

describe("security headers", () => {
  test("every response carries helmet's headers and hides Express", async () => {
    const response = await request(buildApp()).get("/api/health");

    expect(response.headers["x-powered-by"]).toBeUndefined();
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["x-frame-options"]).toBe("SAMEORIGIN");
    expect(response.headers["content-security-policy"]).toContain("default-src 'self'");
  });

  test("the policy allows product images from any http(s) address but never upgrades requests", async () => {
    const response = await request(buildApp()).get("/api/health");
    const policy = response.headers["content-security-policy"];

    expect(policy).toMatch(/img-src [^;]*https:/);
    expect(policy).not.toContain("upgrade-insecure-requests");
  });

  test("error responses carry them too", async () => {
    const response = await request(buildApp()).get("/api/does-not-exist");

    expect(response.status).toBe(404);
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
  });
});

describe("CORS", () => {
  test("the client's origin is allowed, with cookies", async () => {
    const response = await request(buildApp()).get("/api/health").set("Origin", CLIENT_ORIGIN);

    expect(response.headers["access-control-allow-origin"]).toBe(CLIENT_ORIGIN);
    expect(response.headers["access-control-allow-credentials"]).toBe("true");
  });

  test("another origin is never echoed back", async () => {
    const response = await request(buildApp()).get("/api/health").set("Origin", "https://evil.example");

    expect(response.headers["access-control-allow-origin"]).toBe(CLIENT_ORIGIN);
    expect(response.headers["access-control-allow-origin"]).not.toBe("https://evil.example");
  });

  test("a preflight request from the client is answered", async () => {
    const response = await request(buildApp())
      .options("/api/auth/login")
      .set("Origin", CLIENT_ORIGIN)
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "content-type");

    expect(response.status).toBe(204);
    expect(response.headers["access-control-allow-methods"]).toContain("POST");
    expect(response.headers["access-control-allow-origin"]).toBe(CLIENT_ORIGIN);
  });
});

describe("body size limit", () => {
  test("a JSON body over 100 kb is 413 PAYLOAD_TOO_LARGE, not a 500", async () => {
    const response = await request(buildApp())
      .post("/api/auth/login")
      .send({ email: "a@b.co", password: "x".repeat(150 * 1024) });

    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe("PAYLOAD_TOO_LARGE");
  });

  test("a body just under the limit still reaches validation", async () => {
    const response = await request(buildApp())
      .post("/api/auth/login")
      .send({ email: "a@b.co", password: "x".repeat(50 * 1024) });

    expect(response.status).not.toBe(413);
  });
});

describe("production: serving the built client", () => {
  let clientDist;

  beforeAll(() => {
    clientDist = mkdtempSync(join(tmpdir(), "bakkal-dist-"));
    mkdirSync(join(clientDist, "assets"));
    writeFileSync(join(clientDist, "index.html"), INDEX_HTML);
    writeFileSync(join(clientDist, "assets", "app.js"), "console.log('app');");
  });

  afterAll(() => {
    rmSync(clientDist, { recursive: true, force: true });
  });

  const production = () => buildApp({ isProduction: true, clientDist });

  test("serves index.html at /", async () => {
    const response = await request(production()).get("/");

    expect(response.status).toBe(200);
    expect(response.text).toBe(INDEX_HTML);
  });

  test("serves the built files", async () => {
    const response = await request(production()).get("/assets/app.js");

    expect(response.status).toBe(200);
    expect(response.text).toContain("console.log");
  });

  test.each(["/products/3", "/admin/orders", "/login"])("%s falls back to index.html (client routes)", async (path) => {
    const response = await request(production()).get(path);

    expect(response.status).toBe(200);
    expect(response.text).toBe(INDEX_HTML);
  });

  test("unknown /api paths stay JSON 404s and are never index.html", async () => {
    const response = await request(production()).get("/api/does-not-exist");

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  test("the API itself still works", async () => {
    const response = await request(production()).get("/api/health");

    expect(response.body).toEqual({ data: { status: "ok" } });
  });

  test("the login cookie is Secure in production", async () => {
    const app = buildApp({ isProduction: true, clientDist, bcryptCost: 4 });
    const email = "secure@test.local";
    await request(app)
      .post("/api/auth/register")
      .send({ name: "Secure User", email, phone: "05320000009", password: "Secure1234" })
      .expect(201);

    const response = await request(app).post("/api/auth/login").send({ email, password: "Secure1234" });

    expect(response.headers["set-cookie"][0]).toMatch(/HttpOnly/i);
    expect(response.headers["set-cookie"][0]).toMatch(/Secure/i);
  });

  test("in development the client is not served by Express", async () => {
    const response = await request(buildApp({ clientDist })).get("/");

    expect(response.status).toBe(404);
  });
});
