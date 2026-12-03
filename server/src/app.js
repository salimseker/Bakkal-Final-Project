// Builds the Express application. Kept separate from server.js so tests can
// import the app with Supertest without opening a port.

import express from "express";
import { errorHandler } from "./middleware/errorHandler.js";
import { notFound } from "./middleware/notFound.js";

const JSON_BODY_LIMIT = "100kb";

export function createApp() {
  const app = express();

  app.use(express.json({ limit: JSON_BODY_LIMIT }));

  app.get("/api/health", (req, res) => {
    res.json({ data: { status: "ok" } });
  });

  app.use("/api", notFound);
  app.use(errorHandler);

  return app;
}
