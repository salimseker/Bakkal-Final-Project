// Start-up safety: the server refuses to run with a missing or placeholder secret, the role
// guards fail closed, and a file database is created with foreign keys and WAL switched on.

import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, test, vi } from "vitest";
import { validateConfig } from "../src/config.js";
import { createDatabase } from "../src/db/connection.js";
import { requireAdmin } from "../src/middleware/requireAdmin.js";
import { requireCustomer } from "../src/middleware/requireCustomer.js";

describe("validateConfig", () => {
  const good = { jwtSecret: "a-long-random-secret-value", isProduction: true };

  test("accepts a real secret", () => {
    expect(() => validateConfig(good)).not.toThrow();
  });

  test("refuses to start without JWT_SECRET", () => {
    expect(() => validateConfig({ ...good, jwtSecret: "" })).toThrow(/JWT_SECRET is not set/);
  });

  test("refuses the placeholder secret in production, but not while developing", () => {
    const placeholder = { ...good, jwtSecret: "change-me" };

    expect(() => validateConfig(placeholder)).toThrow(/placeholder/);
    expect(() => validateConfig({ ...placeholder, isProduction: false })).not.toThrow();
  });
});

describe.each([
  ["requireAdmin", requireAdmin, "customer"],
  ["requireCustomer", requireCustomer, "admin"],
])("%s", (name, guard, wrongRole) => {
  const run = (user) => {
    const next = vi.fn();
    guard({ user }, {}, next);
    return next;
  };

  test("lets the right role through", () => {
    const rightRole = wrongRole === "admin" ? "customer" : "admin";

    expect(run({ role: rightRole })).toHaveBeenCalledWith();
  });

  test("answers 401 when nobody is logged in (fails closed)", () => {
    const [error] = run(undefined).mock.calls[0];

    expect(error).toMatchObject({ status: 401, code: "UNAUTHORIZED" });
  });

  test("answers 403 for the other role", () => {
    const [error] = run({ role: wrongRole }).mock.calls[0];

    expect(error).toMatchObject({ status: 403, code: "FORBIDDEN" });
  });
});

describe("createDatabase with a file", () => {
  const folder = mkdtempSync(join(tmpdir(), "bakkal-db-"));
  afterAll(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  test("creates the missing folder and the file, with foreign keys and WAL on", () => {
    const file = join(folder, "nested", "bakkal.db");

    const db = createDatabase(file);

    expect(existsSync(file)).toBe(true);
    expect(db.pragma("foreign_keys", { simple: true })).toBe(1);
    expect(db.pragma("journal_mode", { simple: true })).toBe("wal");
    db.close();
  });
});
