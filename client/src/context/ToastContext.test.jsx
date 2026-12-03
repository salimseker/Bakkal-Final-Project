import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { useToast } from "../hooks/useToast.js";
import { TOAST_DURATION_MS } from "./toast.js";
import { ToastProvider } from "./ToastContext.jsx";

function ToastButtons() {
  const toast = useToast();
  return (
    <>
      <button type="button" onClick={() => toast.success("Product saved")}>
        Success
      </button>
      <button type="button" onClick={() => toast.error("Could not save")}>
        Error
      </button>
    </>
  );
}

function renderWithProvider() {
  return render(
    <ToastProvider>
      <ToastButtons />
    </ToastProvider>,
  );
}

describe("ToastProvider and useToast", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("shows a toast in a polite live region with a text prefix", () => {
    renderWithProvider();

    fireEvent.click(screen.getByRole("button", { name: "Success" }));

    const region = screen.getByRole("region", { name: "Notifications" });
    expect(region.querySelector('[aria-live="polite"]')).toHaveTextContent("Success: Product saved");
  });

  test("hides a toast after its duration", () => {
    renderWithProvider();

    fireEvent.click(screen.getByRole("button", { name: "Success" }));
    act(() => vi.advanceTimersByTime(TOAST_DURATION_MS.success - 1));
    expect(screen.getByText("Product saved")).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByText("Product saved")).not.toBeInTheDocument();
  });

  test("keeps error toasts longer than success toasts", () => {
    renderWithProvider();

    fireEvent.click(screen.getByRole("button", { name: "Error" }));
    act(() => vi.advanceTimersByTime(TOAST_DURATION_MS.success));

    expect(screen.getByText("Could not save")).toBeInTheDocument();
  });

  test("closes a toast with its dismiss button", () => {
    renderWithProvider();

    fireEvent.click(screen.getByRole("button", { name: "Error" }));
    fireEvent.click(screen.getByRole("button", { name: "Dismiss notification" }));

    expect(screen.queryByText("Could not save")).not.toBeInTheDocument();
  });

  test("shows at most four toasts, dropping the oldest", () => {
    renderWithProvider();

    for (let count = 0; count < 5; count += 1) {
      fireEvent.click(screen.getByRole("button", { name: "Success" }));
    }

    expect(screen.getAllByText("Product saved")).toHaveLength(4);
  });

  test("useToast throws outside the provider", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => render(<ToastButtons />)).toThrow("useToast must be used inside <ToastProvider>.");

    vi.restoreAllMocks();
  });
});
