// Lets only admins through. Must run after requireAuth.
// Not logged in -> 401, logged in with another role -> 403.

import { ApiError } from "../utils/ApiError.js";

export function requireAdmin(req, res, next) {
  if (!req.user) {
    next(new ApiError(401, "UNAUTHORIZED", "Please log in to continue."));
    return;
  }
  if (req.user.role !== "admin") {
    next(new ApiError(403, "FORBIDDEN", "You do not have permission to do this."));
    return;
  }
  next();
}
