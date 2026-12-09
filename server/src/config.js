// Reads every setting from environment variables in one place.
// Values come from server/.env (loaded by `node --env-file-if-exists=.env`).

import { fileURLToPath } from "node:url";

const DEFAULT_PORT = 3000;
const BCRYPT_COST = 12;
const PLACEHOLDER_JWT_SECRET = "change-me";

const config = Object.freeze({
  port: Number(process.env.PORT) || DEFAULT_PORT,
  nodeEnv: process.env.NODE_ENV ?? "development",
  isProduction: process.env.NODE_ENV === "production",
  jwtSecret: process.env.JWT_SECRET ?? "",
  dbFile: process.env.DB_FILE ?? "data/bakkal.db",
  clientOrigin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
  // The built client, served by Express in production (npm run build creates it).
  clientDist: fileURLToPath(new URL("../../client/dist", import.meta.url)),
  bcryptCost: BCRYPT_COST,
});

/**
 * Throws a readable error when a setting the server cannot run without is missing.
 * server.js calls it before listening, so the server refuses to start without JWT_SECRET.
 */
export function validateConfig(settings = config) {
  if (!settings.jwtSecret) {
    throw new Error(
      "JWT_SECRET is not set. Copy server/.env.example to server/.env and put a long random string in it.",
    );
  }
  if (settings.isProduction && settings.jwtSecret === PLACEHOLDER_JWT_SECRET) {
    throw new Error("JWT_SECRET is still the placeholder value. Set a long random string.");
  }
}

export default config;
