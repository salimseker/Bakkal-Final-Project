import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import { Link, MemoryRouter, Route, Routes } from "react-router";
import RouteAnnouncer from "./RouteAnnouncer.jsx";
import { pageTitle } from "./pageTitle.js";

function Page({ heading, linkTo, linkText }) {
  return (
    <main>
      {heading && <h1>{heading}</h1>}
      {linkTo && <Link to={linkTo}>{linkText}</Link>}
    </main>
  );
}

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <RouteAnnouncer />
      <Routes>
        <Route path="/" element={<Page heading="Welcome to Bakkal" linkTo="/cart" linkText="Cart" />} />
        <Route path="/cart" element={<Page heading="Your cart" />} />
        <Route path="/admin/orders" element={<Page heading="Orders" />} />
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(() => {
  document.title = "";
});

describe("pageTitle", () => {
  test("adds the site name for the shop and the admin panel", () => {
    expect(pageTitle("  Your\n cart ", "/cart")).toBe("Your cart · Bakkal");
    expect(pageTitle("Orders", "/admin/orders")).toBe("Orders · Bakkal Admin");
    expect(pageTitle(undefined, "/")).toBe("Bakkal");
    expect(pageTitle("Welcome to Bakkal", "/")).toBe("Welcome to Bakkal");
  });
});

describe("RouteAnnouncer", () => {
  test("titles the first page without announcing it", async () => {
    renderAt("/admin/orders");

    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(document.title).toBe("Orders · Bakkal Admin");
    expect(screen.queryByText("Orders · Bakkal Admin")).not.toBeInTheDocument();
  });

  test("titles and announces the next page", async () => {
    renderAt("/");
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

    await userEvent.click(screen.getByRole("link", { name: "Cart" }));

    expect(await screen.findByText("Your cart · Bakkal")).toHaveAttribute("aria-live", "polite");
    expect(document.title).toBe("Your cart · Bakkal");
  });
});
