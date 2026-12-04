// An error that the API turns into a JSON error response:
//   { "error": { "code", "message", "details" } }
// Throw it from routes, services or middleware: throw new ApiError(404, "NOT_FOUND", "...").

export class ApiError extends Error {
  /**
   * @param {number} status HTTP status code
   * @param {string} code machine-readable code from the API contract, e.g. "EMAIL_TAKEN"
   * @param {string} message readable message for the user
   * @param {unknown[]} [details] optional extra information, e.g. one entry per invalid field
   */
  constructor(status, code, message, details) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
