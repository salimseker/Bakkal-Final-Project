import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { useDebouncedValue } from "./useDebouncedValue.js";

const DELAY_MS = 300;

describe("useDebouncedValue", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("returns the first value immediately", () => {
    const { result } = renderHook(() => useDebouncedValue("milk", DELAY_MS));
    expect(result.current).toBe("milk");
  });

  test("updates only after the value stops changing for the delay", () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, DELAY_MS), {
      initialProps: { value: "m" },
    });

    rerender({ value: "mi" });
    act(() => vi.advanceTimersByTime(DELAY_MS - 1));
    expect(result.current).toBe("m");

    rerender({ value: "mil" });
    act(() => vi.advanceTimersByTime(DELAY_MS - 1));
    expect(result.current).toBe("m");

    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe("mil");
  });
});
