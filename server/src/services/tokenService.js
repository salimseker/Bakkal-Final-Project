// Creates and checks the login token: a signed JWT kept in the `bakkal_token` cookie.
// The cookie is httpOnly (JavaScript cannot read it), SameSite=Lax, and Secure in production.
// The token holds only the user id; the role is always read from the database.

import jwt from "jsonwebtoken";

export const AUTH_COOKIE_NAME = "bakkal_token";

const TOKEN_LIFETIME_SECONDS = 7 * 24 * 60 * 60; // 7 days
const SIGNING_ALGORITHM = "HS256";

export function createTokenService({ secret, isProduction }) {
  const cookieOptions = {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction,
    path: "/",
  };

  function sign(user) {
    return jwt.sign({}, secret, {
      subject: String(user.id),
      expiresIn: TOKEN_LIFETIME_SECONDS,
      algorithm: SIGNING_ALGORITHM,
    });
  }

  /** Returns { userId } for a valid token, or null for a bad, forged or expired one. */
  function verify(token) {
    try {
      const payload = jwt.verify(token, secret, { algorithms: [SIGNING_ALGORITHM] });
      const userId = Number(payload.sub);
      return Number.isInteger(userId) ? { userId } : null;
    } catch {
      return null;
    }
  }

  function setCookie(res, user) {
    res.cookie(AUTH_COOKIE_NAME, sign(user), {
      ...cookieOptions,
      maxAge: TOKEN_LIFETIME_SECONDS * 1000,
    });
  }

  function clearCookie(res) {
    res.clearCookie(AUTH_COOKIE_NAME, cookieOptions);
  }

  return { sign, verify, setCookie, clearCookie };
}
