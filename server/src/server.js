// Entry point: creates the app and starts listening.

import { createApp } from "./app.js";
import config from "./config.js";

const app = createApp();

app.listen(config.port, () => {
  console.log(`Bakkal API listening on http://localhost:${config.port}`);
});
