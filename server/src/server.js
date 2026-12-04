// Entry point: checks the settings, opens the database, creates the app and starts listening.

import { createApp } from "./app.js";
import config, { validateConfig } from "./config.js";
import { createDatabase } from "./db/connection.js";

try {
  validateConfig(config);
} catch (error) {
  console.error(`Cannot start the server: ${error.message}`);
  process.exit(1);
}

const db = createDatabase();
const app = createApp({ db });

app.listen(config.port, () => {
  console.log(`Bakkal API listening on http://localhost:${config.port}`);
});
