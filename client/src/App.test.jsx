import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import App from "./App.jsx";

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe("App routes", () => {
  beforeEach(() => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 200 }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("renders the shop route", async () => {
    renderAt("/");

    expect(screen.getByRole("heading", { name: "Bakkal" })).toBeInTheDocument();
    expect(await screen.findByText("connected")).toBeInTheDocument();
  });

  test("renders the admin route", () => {
    renderAt("/admin");

    expect(screen.getByRole("heading", { name: "Bakkal admin" })).toBeInTheDocument();
  });
});
