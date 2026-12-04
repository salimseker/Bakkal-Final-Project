import cookieParser from "cookie-parser";
import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { describe, expect, test } from "vitest";
import { createApp } from "../src/app.js";
import { IN_MEMORY, createDatabase } from "../src/db/connection.js";
import { errorHandler } from "../src/middleware/errorHandler.js";
import { requireAdmin } from "../src/middleware/requireAdmin.js";
import { createRequireAuth } from "../src/middleware/requireAuth.js";
import { createUsersRepo } from "../src/repositories/usersRepo.js";
import { createTokenService } from "../src/services/tokenService.js";

const SECRET = "test-secret-for-the-auth-tests";
const FAST_BCRYPT_COST = 4; // the real cost (12) is tested once; the rest would be slow

const validUser = {
  name: "Ayşe Demir",
  email: "ayse.demir@example.com",
  phone: "05321234567",
  password: "Sifre1234",
};

function createTestApp(options = {}) {
  const db = createDatabase(IN_MEMORY);
  const app = createApp({
    db,
    jwtSecret: SECRET,
    bcryptCost: FAST_BCRYPT_COST,
    authRateLimit: { limit: 1000 },
    ...options,
  });
  return { app, db };
}

function registerUser(app, overrides = {}) {
  return request(app)
    .post("/api/auth/register")
    .send({ ...validUser, ...overrides });
}

function getAuthCookie(response) {
  const cookies = response.headers["set-cookie"] ?? [];
  return cookies.find((cookie) => cookie.startsWith("bakkal_token="));
}

// "bakkal_token=abc; Path=/; ..." -> "bakkal_token=abc", ready for a Cookie header
function toCookieHeader(setCookie) {
  return setCookie.split(";")[0];
}

describe("POST /api/auth/register", () => {
  test("creates a customer, returns the user and sets the login cookie", async () => {
    const { app } = createTestApp();

    const response = await registerUser(app);

    expect(response.status).toBe(201);
    expect(response.body.data).toEqual({
      id: expect.any(Number),
      name: "Ayşe Demir",
      email: "ayse.demir@example.com",
      phone: "05321234567",
      role: "customer",
      createdAt: expect.any(String),
    });

    const cookie = getAuthCookie(response);
    expect(cookie).toBeDefined();
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Path=\//);
    expect(cookie).toMatch(/Max-Age=604800/); // 7 days
    expect(cookie).not.toMatch(/Secure/i);
  });

  test("never returns the password or its hash", async () => {
    const { app } = createTestApp();

    const response = await registerUser(app);

    expect(JSON.stringify(response.body)).not.toMatch(/password|hash|\$2/i);
  });

  test("ignores a role sent by the client: nobody can register as admin", async () => {
    const { app, db } = createTestApp();

    const response = await registerUser(app, { role: "admin" });

    expect(response.status).toBe(201);
    expect(response.body.data.role).toBe("customer");
    expect(db.prepare("SELECT role FROM users").get().role).toBe("customer");
  });

  test("stores the email trimmed and in lower case", async () => {
    const { app, db } = createTestApp();

    await registerUser(app, { email: "  Ayse.Demir@Example.COM " });

    expect(db.prepare("SELECT email FROM users").get().email).toBe("ayse.demir@example.com");
  });

  test("stores a bcrypt hash with cost 12, never the plain password", async () => {
    const { app, db } = createTestApp({ bcryptCost: 12 });

    await registerUser(app);

    const { password_hash: hash } = db.prepare("SELECT password_hash FROM users").get();
    expect(hash).toMatch(/^\$2[aby]\$12\$/);
    expect(hash).not.toContain(validUser.password);
  });

  test("answers 409 EMAIL_TAKEN for an email that exists, whatever its case", async () => {
    const { app } = createTestApp();
    await registerUser(app);

    const response = await registerUser(app, { email: "AYSE.DEMIR@example.com" });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("EMAIL_TAKEN");
    expect(getAuthCookie(response)).toBeUndefined();
  });

  test.each([
    ["a name that is too short", { name: "A" }, "name"],
    ["a name that is too long", { name: "x".repeat(61) }, "name"],
    ["an invalid email", { email: "not-an-email" }, "email"],
    ["an email that is too long", { email: `${"a".repeat(115)}@x.com` }, "email"],
    ["a phone without the leading 05", { phone: "5321234567" }, "phone"],
    ["a phone that is too short", { phone: "0532123" }, "phone"],
    ["a password under 8 characters", { password: "Ab1" }, "password"],
    ["a password without a digit", { password: "OnlyLetters" }, "password"],
    ["a password without a letter", { password: "12345678" }, "password"],
    ["a password over 72 characters", { password: `a1${"x".repeat(71)}` }, "password"],
    ["a password over 72 bytes", { password: `${"ü".repeat(40)}1` }, "password"],
  ])("answers 400 for %s", async (label, overrides, field) => {
    const { app, db } = createTestApp();

    const response = await registerUser(app, overrides);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.details.map((d) => d.field)).toContain(field);
    expect(db.prepare("SELECT COUNT(*) AS n FROM users").get().n).toBe(0);
  });

  test("answers 400 and lists every missing field", async () => {
    const { app } = createTestApp();

    const response = await request(app).post("/api/auth/register").send({});

    expect(response.status).toBe(400);
    expect(response.body.error.details.map((d) => d.field)).toEqual([
      "name",
      "email",
      "phone",
      "password",
    ]);
  });
});

describe("POST /api/auth/login", () => {
  test("logs in and sets the cookie; the email is not case sensitive", async () => {
    const { app } = createTestApp();
    await registerUser(app);

    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "AYSE.Demir@example.com", password: validUser.password });

    expect(response.status).toBe(200);
    expect(response.body.data.email).toBe("ayse.demir@example.com");
    expect(getAuthCookie(response)).toMatch(/HttpOnly/i);
  });

  test("answers 401 INVALID_CREDENTIALS with the same message for a wrong password and an unknown email", async () => {
    const { app } = createTestApp();
    await registerUser(app);

    const wrongPassword = await request(app)
      .post("/api/auth/login")
      .send({ email: validUser.email, password: "Wrong1234" });
    const unknownEmail = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@example.com", password: "Wrong1234" });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error.code).toBe("INVALID_CREDENTIALS");
    expect(unknownEmail.body).toEqual(wrongPassword.body);
    expect(getAuthCookie(wrongPassword)).toBeUndefined();
  });

  test("answers 400 when the email or password is missing", async () => {
    const { app } = createTestApp();

    const response = await request(app).post("/api/auth/login").send({});

    expect(response.status).toBe(400);
    expect(response.body.error.details.map((d) => d.field)).toEqual(["email", "password"]);
  });
});

describe("GET /api/auth/me", () => {
  test("returns the logged-in user", async () => {
    const { app } = createTestApp();
    const agent = request.agent(app);
    await agent.post("/api/auth/register").send(validUser);

    const response = await agent.get("/api/auth/me");

    expect(response.status).toBe(200);
    expect(response.body.data.email).toBe(validUser.email);
  });

  test("answers 401 without a cookie", async () => {
    const { app } = createTestApp();

    const response = await request(app).get("/api/auth/me");

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  test.each([
    ["a random string", () => "not-a-jwt"],
    ["a token signed with another secret", () => jwt.sign({}, "other-secret", { subject: "1" })],
    ["an expired token", () => jwt.sign({}, SECRET, { subject: "1", expiresIn: -10 })],
    ["a token without a subject", () => jwt.sign({}, SECRET)],
    ["an unsigned token", () => jwt.sign({}, "", { subject: "1", algorithm: "none" })],
  ])("answers 401 for %s", async (label, makeToken) => {
    const { app } = createTestApp();
    await registerUser(app);

    const response = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `bakkal_token=${makeToken()}`);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  test("answers 401 when the user of a valid token no longer exists", async () => {
    const { app, db } = createTestApp();
    const registered = await registerUser(app);
    db.prepare("DELETE FROM users").run();

    const response = await request(app)
      .get("/api/auth/me")
      .set("Cookie", toCookieHeader(getAuthCookie(registered)));

    expect(response.status).toBe(401);
  });

  test("marks the cookie Secure in production", async () => {
    const { app } = createTestApp({ isProduction: true });

    const response = await registerUser(app);

    expect(getAuthCookie(response)).toMatch(/Secure/i);
  });
});

describe("POST /api/auth/logout", () => {
  test("clears the cookie and answers 204", async () => {
    const { app } = createTestApp();
    const agent = request.agent(app);
    await agent.post("/api/auth/register").send(validUser);

    const response = await agent.post("/api/auth/logout");

    expect(response.status).toBe(204);
    expect(response.body).toEqual({});
    expect(getAuthCookie(response)).toMatch(/^bakkal_token=;.*Expires=Thu, 01 Jan 1970/);

    const afterLogout = await agent.get("/api/auth/me");
    expect(afterLogout.status).toBe(401);
  });

  test("answers 401 when nobody is logged in", async () => {
    const { app } = createTestApp();

    const response = await request(app).post("/api/auth/logout");

    expect(response.status).toBe(401);
  });
});

describe("PATCH /api/auth/me", () => {
  test("updates the name and phone", async () => {
    const { app } = createTestApp();
    const agent = request.agent(app);
    await agent.post("/api/auth/register").send(validUser);

    const response = await agent
      .patch("/api/auth/me")
      .send({ name: "Ayşe Yılmaz", phone: "05559876543" });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ name: "Ayşe Yılmaz", phone: "05559876543" });
    expect((await agent.get("/api/auth/me")).body.data.name).toBe("Ayşe Yılmaz");
  });

  test("changes only the fields that are sent", async () => {
    const { app } = createTestApp();
    const agent = request.agent(app);
    await agent.post("/api/auth/register").send(validUser);

    const response = await agent.patch("/api/auth/me").send({ name: "Only Name" });

    expect(response.body.data.name).toBe("Only Name");
    expect(response.body.data.phone).toBe(validUser.phone);
  });

  test("cannot change the email or the role", async () => {
    const { app } = createTestApp();
    const agent = request.agent(app);
    await agent.post("/api/auth/register").send(validUser);

    const response = await agent
      .patch("/api/auth/me")
      .send({ email: "hacker@example.com", role: "admin" });

    expect(response.status).toBe(200);
    expect(response.body.data.email).toBe(validUser.email);
    expect(response.body.data.role).toBe("customer");
  });

  test("answers 400 for an invalid phone", async () => {
    const { app } = createTestApp();
    const agent = request.agent(app);
    await agent.post("/api/auth/register").send(validUser);

    const response = await agent.patch("/api/auth/me").send({ phone: "123" });

    expect(response.status).toBe(400);
    expect(response.body.error.details[0].field).toBe("phone");
  });

  test("answers 401 when nobody is logged in", async () => {
    const { app } = createTestApp();

    const response = await request(app).patch("/api/auth/me").send({ name: "Someone" });

    expect(response.status).toBe(401);
  });
});

describe("PUT /api/auth/me/password", () => {
  async function loggedInAgent(app) {
    const agent = request.agent(app);
    await agent.post("/api/auth/register").send(validUser);
    return agent;
  }

  test("changes the password: the old one stops working, the new one works", async () => {
    const { app } = createTestApp();
    const agent = await loggedInAgent(app);

    const response = await agent
      .put("/api/auth/me/password")
      .send({ currentPassword: validUser.password, newPassword: "NewSecret99" });

    expect(response.status).toBe(204);

    const oldLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: validUser.email, password: validUser.password });
    const newLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: validUser.email, password: "NewSecret99" });
    expect(oldLogin.status).toBe(401);
    expect(newLogin.status).toBe(200);
  });

  test("answers 400 VALIDATION_ERROR on currentPassword when it is wrong", async () => {
    const { app } = createTestApp();
    const agent = await loggedInAgent(app);

    const response = await agent
      .put("/api/auth/me/password")
      .send({ currentPassword: "Wrong1234", newPassword: "NewSecret99" });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.details).toEqual([
      { field: "currentPassword", message: "Current password is incorrect." },
    ]);
  });

  test("answers 400 when the new password breaks the rules", async () => {
    const { app } = createTestApp();
    const agent = await loggedInAgent(app);

    const response = await agent
      .put("/api/auth/me/password")
      .send({ currentPassword: validUser.password, newPassword: "short" });

    expect(response.status).toBe(400);
    expect(response.body.error.details.map((d) => d.field)).toContain("newPassword");
  });

  test("answers 401 when nobody is logged in", async () => {
    const { app } = createTestApp();

    const response = await request(app)
      .put("/api/auth/me/password")
      .send({ currentPassword: validUser.password, newPassword: "NewSecret99" });

    expect(response.status).toBe(401);
  });
});

describe("requireAdmin", () => {
  // A small app with one admin-only route: the real admin routes come later.
  function buildAdminOnlyApp(db) {
    const tokens = createTokenService({ secret: SECRET, isProduction: false });
    const requireAuth = createRequireAuth({ usersRepo: createUsersRepo(db), tokens });
    const app = express();
    app.use(cookieParser());
    app.get("/admin-only", requireAuth, requireAdmin, (req, res) => res.json({ data: "secret" }));
    app.use(errorHandler);
    return app;
  }

  test("answers 401 without a login, 403 for a customer and 200 for an admin", async () => {
    const { app, db } = createTestApp();
    const adminOnly = buildAdminOnlyApp(db);
    const registered = await registerUser(app);
    const cookie = toCookieHeader(getAuthCookie(registered));

    const anonymous = await request(adminOnly).get("/admin-only");
    expect(anonymous.status).toBe(401);

    const customer = await request(adminOnly).get("/admin-only").set("Cookie", cookie);
    expect(customer.status).toBe(403);
    expect(customer.body.error.code).toBe("FORBIDDEN");

    // The role is read from the database on every request, so promoting the user
    // takes effect without logging in again.
    db.prepare("UPDATE users SET role = 'admin'").run();
    const admin = await request(adminOnly).get("/admin-only").set("Cookie", cookie);
    expect(admin.status).toBe(200);
  });
});

describe("rate limit on login and register", () => {
  test("allows the configured number of attempts, then answers 429 RATE_LIMITED", async () => {
    const { app } = createTestApp({ authRateLimit: { limit: 3 } });

    // register and login share one counter
    expect((await registerUser(app)).status).toBe(201);
    const firstLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: validUser.email, password: validUser.password });
    expect(firstLogin.status).toBe(200);
    const wrongLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: validUser.email, password: "Wrong1234" });
    expect(wrongLogin.status).toBe(401);

    const blocked = await request(app)
      .post("/api/auth/login")
      .send({ email: validUser.email, password: validUser.password });

    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe("RATE_LIMITED");
  });

  test("does not limit the other auth endpoints", async () => {
    const { app } = createTestApp({ authRateLimit: { limit: 1 } });
    const agent = request.agent(app);
    await agent.post("/api/auth/register").send(validUser);

    for (let i = 0; i < 3; i += 1) {
      expect((await agent.get("/api/auth/me")).status).toBe(200);
    }
  });
});
