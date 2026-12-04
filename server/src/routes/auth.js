// /api/auth: register, login, logout and the logged-in user's profile.
// Routers stay thin: validate, call the service, send the envelope.

import { Router } from "express";
import { validate } from "../middleware/validate.js";
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from "../validation/authSchemas.js";

export function createAuthRouter({ authService, requireAuth, tokens, authLimiter }) {
  const router = Router();

  router.post("/register", authLimiter, validate({ body: registerSchema }), async (req, res) => {
    const user = await authService.register(req.validated.body);
    tokens.setCookie(res, user);
    res.status(201).json({ data: user });
  });

  router.post("/login", authLimiter, validate({ body: loginSchema }), async (req, res) => {
    const user = await authService.login(req.validated.body);
    tokens.setCookie(res, user);
    res.json({ data: user });
  });

  router.post("/logout", requireAuth, (req, res) => {
    tokens.clearCookie(res);
    res.status(204).end();
  });

  router.get("/me", requireAuth, (req, res) => {
    res.json({ data: req.user });
  });

  router.patch("/me", requireAuth, validate({ body: updateProfileSchema }), (req, res) => {
    const user = authService.updateProfile(req.user.id, req.validated.body);
    res.json({ data: user });
  });

  router.put(
    "/me/password",
    requireAuth,
    validate({ body: changePasswordSchema }),
    async (req, res) => {
      await authService.changePassword(req.user.id, req.validated.body);
      res.status(204).end();
    },
  );

  return router;
}
