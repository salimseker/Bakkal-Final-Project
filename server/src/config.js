// Reads every setting from environment variables in one place.
// Values come from server/.env (loaded by `node --env-file-if-exists=.env`).

const DEFAULT_PORT = 3000;

const config = Object.freeze({
  port: Number(process.env.PORT) || DEFAULT_PORT,
  nodeEnv: process.env.NODE_ENV ?? "development",
  isProduction: process.env.NODE_ENV === "production",
  jwtSecret: process.env.JWT_SECRET ?? "",
  dbFile: process.env.DB_FILE ?? "data/bakkal.db",
  clientOrigin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
});

export default config;
