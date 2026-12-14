import { describe, expect, test } from "vitest";
import { canCancelStatus, moveLabel, nextStatusOf } from "./orderStatusFlow.js";

describe("order status flow", () => {
  test.each([
    ["received", "preparing"],
    ["preparing", "on_the_way"],
    ["on_the_way", "delivered"],
    ["delivered", null],
    ["cancelled", null],
  ])("the step after %s is %s", (status, next) => {
    expect(nextStatusOf(status)).toBe(next);
  });

  test("only received and preparing orders can be cancelled", () => {
    expect(["received", "preparing", "on_the_way", "delivered", "cancelled"].filter(canCancelStatus)).toEqual([
      "received",
      "preparing",
    ]);
  });

  test("names the button after the next status", () => {
    expect(moveLabel("on_the_way")).toBe("Move to On the way");
  });
});
