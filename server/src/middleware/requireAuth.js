// Lets only logged-in users through. Reads the token from the cookie, loads the user from
// the database (so a deleted user or a changed role takes effect immediately) and puts it
// on `req.user`. Answers 401 UNAUTHORIZED otherwise.

import { AUTH_COOKIE_NAME } from "../services/tokenService.js";
import { ApiError } from "../utils/ApiError.js";

export function createRequireAuth({ usersRepo, tokens }) {
  return function requireAuth(req, res, next) {
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    const payload = token ? tokens.verify(token) : null;
    const user = payload ? usersRepo.findById(payload.userId) : null;

    if (!user) {
      next(new ApiError(401, "UNAUTHORIZED", "Please log in to continue."));
      return;
    }

    req.user = user;
    next();
  };
}
