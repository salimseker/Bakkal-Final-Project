// Opens a SQLite database, applies the pragmas and creates the schema.
// Exported as a function so every test can get its own fresh in-memory database.

import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import config from "../config.js";

export const IN_MEMORY = ":memory:";

const SCHEMA_PATH = resolve(dirname(fileURLToPath(import.meta.url)), "schema.sql");

/**
 * Opens the database at `file` (default: DB_FILE from the environment),
 * turns on foreign keys and WAL, and makes sure every table exists.
 * Pass ":memory:" for a throw-away database (tests).
 */
export function createDatabase(file = config.dbFile) {
  const isMemory = file === IN_MEMORY;
  if (!isMemory) {
    mkdirSync(dirname(resolve(file)), { recursive: true });
  }

  const db = new Database(file);
  db.pragma("foreign_keys = ON");
  if (!isMemory) {
    // WAL is not available for in-memory databases.
    db.pragma("journal_mode = WAL");
  }
  db.exec(readFileSync(SCHEMA_PATH, "utf8"));
  return db;
}
