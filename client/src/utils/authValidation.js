// Client-side checks for the login, register and account forms. They mirror the
// server's zod rules (API.md "Validation limits") so most mistakes are shown
// before sending; the server still has the final word.
// Each validator returns { field: message } with only the invalid fields.

import {
  EMAIL_MAX_LENGTH,
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PHONE_PATTERN,
} from "./constants.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LETTER_PATTERN = /\p{L}/u;
const DIGIT_PATTERN = /\d/;

export function validateName(name) {
  const trimmed = name.trim();
  if (!trimmed) return "Name is required.";
  if (trimmed.length < NAME_MIN_LENGTH) return `Name must be at least ${NAME_MIN_LENGTH} characters.`;
  if (trimmed.length > NAME_MAX_LENGTH) return `Name must be at most ${NAME_MAX_LENGTH} characters.`;
  return null;
}

export function validateEmail(email) {
  const trimmed = email.trim();
  if (!trimmed) return "Email is required.";
  if (trimmed.length > EMAIL_MAX_LENGTH) {
    return `Email must be at most ${EMAIL_MAX_LENGTH} characters.`;
  }
  if (!EMAIL_PATTERN.test(trimmed)) return "Enter a valid email address.";
  return null;
}

export function validatePhone(phone) {
  const trimmed = phone.trim();
  if (!trimmed) return "Phone number is required.";
  if (!PHONE_PATTERN.test(trimmed)) return "Enter an 11-digit mobile number starting with 05.";
  return null;
}

export function validateNewPassword(password) {
  if (!password) return "Password is required.";
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return `Password must be at most ${PASSWORD_MAX_LENGTH} characters.`;
  }
  if (!LETTER_PATTERN.test(password)) return "Password must contain at least one letter.";
  if (!DIGIT_PATTERN.test(password)) return "Password must contain at least one digit.";
  return null;
}

function collectErrors(checks) {
  return Object.fromEntries(Object.entries(checks).filter(([, message]) => message));
}

export function validateLogin({ email, password }) {
  return collectErrors({
    email: validateEmail(email),
    password: password ? null : "Password is required.",
  });
}

export function validateRegister({ name, email, phone, password, confirmPassword }) {
  return collectErrors({
    name: validateName(name),
    email: validateEmail(email),
    phone: validatePhone(phone),
    password: validateNewPassword(password),
    confirmPassword: password === confirmPassword ? null : "Passwords do not match.",
  });
}

export function validateProfile({ name, phone }) {
  return collectErrors({ name: validateName(name), phone: validatePhone(phone) });
}

export function validatePasswordChange({ currentPassword, newPassword, confirmPassword }) {
  return collectErrors({
    currentPassword: currentPassword ? null : "Current password is required.",
    newPassword: validateNewPassword(newPassword),
    confirmPassword: newPassword === confirmPassword ? null : "Passwords do not match.",
  });
}
