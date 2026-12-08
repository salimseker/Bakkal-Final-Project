import { describe, expect, test } from "vitest";
import { CATEGORY_ICON_MAX_LENGTH, CATEGORY_NAME_MAX_LENGTH, validateCategory } from "./validateCategory.js";

describe("validateCategory", () => {
  test("accepts a name within the limits, with or without an icon", () => {
    expect(validateCategory({ name: "Dairy", icon: "🥛" })).toEqual({});
    expect(validateCategory({ name: "x".repeat(CATEGORY_NAME_MAX_LENGTH), icon: "" })).toEqual({});
  });

  test("rejects a name that is too short once trimmed, or too long", () => {
    expect(validateCategory({ name: " a ", icon: "" })).toHaveProperty("name");
    expect(validateCategory({ name: "x".repeat(CATEGORY_NAME_MAX_LENGTH + 1), icon: "" })).toHaveProperty("name");
  });

  test("rejects an icon that is too long", () => {
    expect(validateCategory({ name: "Dairy", icon: "x".repeat(CATEGORY_ICON_MAX_LENGTH + 1) })).toHaveProperty("icon");
  });
});
