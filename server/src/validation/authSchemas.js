// zod schemas for the authentication endpoints. Limits come from the API contract.

import { z } from "zod";

const MAX_PASSWORD_BYTES = 72; // bcrypt ignores everything after 72 bytes

const nameSchema = z
  .string({ error: "Name is required." })
  .trim()
  .min(2, "Name must be at least 2 characters.")
  .max(60, "Name must be at most 60 characters.");

const emailSchema = z
  .string({ error: "Email is required." })
  .trim()
  .toLowerCase()
  .max(120, "Email must be at most 120 characters.")
  .pipe(z.email("Enter a valid email address."));

const phoneSchema = z
  .string({ error: "Phone number is required." })
  .trim()
  .regex(/^05\d{9}$/, "Enter an 11-digit mobile number starting with 05.");

const newPasswordSchema = z
  .string({ error: "Password is required." })
  .min(8, "Password must be at least 8 characters.")
  .max(MAX_PASSWORD_BYTES, "Password must be at most 72 characters.")
  .refine((value) => Buffer.byteLength(value) <= MAX_PASSWORD_BYTES, "Password is too long.")
  .regex(/\p{L}/u, "Password must contain at least one letter.")
  .regex(/\d/, "Password must contain at least one digit.");

// Existing passwords are only checked for presence, never against the creation rules.
const existingPasswordSchema = (message) =>
  z.string({ error: message }).min(1, message).max(MAX_PASSWORD_BYTES, message);

export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  phone: phoneSchema,
  password: newPasswordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: existingPasswordSchema("Password is required."),
});

export const updateProfileSchema = z.object({
  name: nameSchema.optional(),
  phone: phoneSchema.optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: existingPasswordSchema("Current password is required."),
  newPassword: newPasswordSchema,
});
