import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { useApi } from "./useApi.js";

describe("useApi", () => {
  test("starts loading, then returns data and meta from the envelope", async () => {
    const load = vi.fn().mockResolvedValue({ data: ["milk"], meta: { page: 1 } });
    const { result } = renderHook(() => useApi(load));

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual(["milk"]);
    expect(result.current.meta).toEqual({ page: 1 });
    expect(result.current.error).toBeNull();
    expect(load.mock.calls[0][0]).toBeInstanceOf(AbortSignal);
  });

  test("returns the error and loads again on reload", async () => {
    const failure = new Error("Server down");
    const load = vi.fn().mockRejectedValueOnce(failure).mockResolvedValueOnce({ data: 42 });
    const { result } = renderHook(() => useApi(load));

    await waitFor(() => expect(result.current.error).toBe(failure));
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.data).toBe(42));
    expect(result.current.error).toBeNull();
  });

  test("aborts the old request when deps change", async () => {
    const signals = [];
    const load = (signal) => {
      signals.push(signal);
      return new Promise(() => {});
    };
    const { rerender } = renderHook(({ page }) => useApi(load, [page]), {
      initialProps: { page: 1 },
    });

    await waitFor(() => expect(signals).toHaveLength(1));
    rerender({ page: 2 });
    await waitFor(() => expect(signals).toHaveLength(2));
    expect(signals[0].aborted).toBe(true);
    expect(signals[1].aborted).toBe(false);
  });
});
