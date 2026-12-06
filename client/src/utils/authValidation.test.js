import { describe, expect, test } from "vitest";
import { validateLogin, validateNewPassword, validateRegister } from "./authValidation.js";

const VALID_REGISTER = {
  name: "Ayşe Yılmaz",
  email: "ayse@example.com",
  phone: "05321234567",
  password: "secret123",
  confirmPassword: "secret123",
};

describe("validateRegister", () => {
  test("accepts a valid form", () => {
    expect(validateRegister(VALID_REGISTER)).toEqual({});
  });

  test("reports every invalid field with the server's wording", () => {
    const errors = validateRegister({
      name: " A ",
      email: "not-an-email",
      phone: "5321234567",
      password: "short",
      confirmPassword: "other",
    });

    expect(errors).toEqual({
      name: "Name must be at least 2 characters.",
      email: "Enter a valid email address.",
      phone: "Enter an 11-digit mobile number starting with 05.",
      password: "Password must be at least 8 characters.",
      confirmPassword: "Passwords do not match.",
    });
  });

  test("requires every field", () => {
    const errors = validateRegister({
      name: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: "",
    });
    expect(Object.keys(errors)).toEqual(["name", "email", "phone", "password"]);
  });
});

describe("validateNewPassword", () => {
  test("needs a letter and a digit", () => {
    expect(validateNewPassword("12345678")).toBe("Password must contain at least one letter.");
    expect(validateNewPassword("abcdefgh")).toBe("Password must contain at least one digit.");
    expect(validateNewPassword("şifre1234")).toBeNull();
  });

  test("allows at most 72 characters", () => {
    expect(validateNewPassword(`a1${"x".repeat(70)}`)).toBeNull();
    expect(validateNewPassword(`a1${"x".repeat(71)}`)).toBe(
      "Password must be at most 72 characters.",
    );
  });
});

describe("validateLogin", () => {
  test("needs an email and a password", () => {
    expect(validateLogin({ email: "", password: "" })).toEqual({
      email: "Email is required.",
      password: "Password is required.",
    });
    expect(validateLogin({ email: " ayse@example.com ", password: "x" })).toEqual({});
  });
});
