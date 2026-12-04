// Validates the request with zod schemas.
//
//   router.post("/", validate({ body: createSchema }), handler)
//
// On success the parsed values (trimmed, coerced, unknown fields removed) are in
// `req.validated.body`, `req.validated.query` and `req.validated.params`. Handlers must
// read them from there, never from the raw `req.body`.
// On failure the request ends with 400 VALIDATION_ERROR and one detail per invalid field.

import { ApiError } from "../utils/ApiError.js";

const SOURCES = ["params", "query", "body"];

function toDetails(zodError, source) {
  return zodError.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join(".") : source,
    message: issue.message,
  }));
}

export function validate(schemas) {
  return (req, res, next) => {
    const validated = {};
    const details = [];

    for (const source of SOURCES) {
      const schema = schemas[source];
      if (!schema) {
        continue;
      }
      // express.json() leaves req.body undefined when the request has no body.
      const result = schema.safeParse(req[source] ?? {});
      if (result.success) {
        validated[source] = result.data;
      } else {
        details.push(...toDetails(result.error, source));
      }
    }

    if (details.length > 0) {
      next(new ApiError(400, "VALIDATION_ERROR", "Some fields are invalid.", details));
      return;
    }

    req.validated = validated;
    next();
  };
}
