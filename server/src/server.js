// Entry point: checks the settings, opens the database, creates the app and starts listening.

import { existsSync } from "node:fs";
import { join } from "node:path";
import { createApp } from "./app.js";
import config, { validateConfig } from "./config.js";
import { createDatabase } from "./db/connection.js";

try {
  validateConfig(config);
} catch (error) {
  console.error(`Cannot start the server: ${error.message}`);
  process.exit(1);
}

if (config.isProduction && !existsSync(join(config.clientDist, "index.html"))) {
  console.warn("client/dist was not found: only the API works. Run `npm run build` first.");
}

const db = createDatabase();
const app = createApp({ db });

app.listen(config.port, () => {
  console.log(`Bakkal API listening on http://localhost:${config.port}`);
});
