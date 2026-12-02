// Builds the Express application. Kept separate from server.js so tests can
// import the app with Supertest without opening a port.

import express from "express";

const JSON_BODY_LIMIT = "100kb";

function sendError(res, status, code, message) {
  res.status(status).json({ error: { code, message } });
}

function notFound(req, res) {
  sendError(res, 404, "NOT_FOUND", `No route for ${req.method} ${req.originalUrl}.`);
}

// Express recognises error handlers by their four parameters.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err.type === "entity.parse.failed") {
    sendError(res, 400, "INVALID_JSON", "The request body is not valid JSON.");
    return;
  }
  console.error(err);
  sendError(res, 500, "INTERNAL_ERROR", "Something went wrong. Please try again.");
}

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
