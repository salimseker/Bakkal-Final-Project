import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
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

  test("keeps the title in step when the heading changes on the same page", async () => {
    function CartPage() {
      const [count, setCount] = useState(1);
      return (
        <main>
          <h1>{count > 0 ? `Your cart (${count} product)` : "Your cart"}</h1>
          <button type="button" onClick={() => setCount(0)}>
            Empty cart
          </button>
        </main>
      );
    }
    render(
      <MemoryRouter initialEntries={["/cart"]}>
        <RouteAnnouncer />
        <Routes>
          <Route path="/cart" element={<CartPage />} />
        </Routes>
      </MemoryRouter>,
    );
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(document.title).toBe("Your cart (1 product) · Bakkal");

    await userEvent.click(screen.getByRole("button", { name: "Empty cart" }));

    await waitFor(() => expect(document.title).toBe("Your cart · Bakkal"));
    // Only the title follows: a heading change on the same page is not announced.
    expect(screen.queryByText("Your cart · Bakkal")).not.toBeInTheDocument();
  });
});
