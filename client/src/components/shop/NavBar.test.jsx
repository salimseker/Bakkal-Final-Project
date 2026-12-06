import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router";
import { describe, expect, test, vi } from "vitest";
import { createAuth, renderWithProviders } from "../../test/renderWithProviders.jsx";
import NavBar from "./NavBar.jsx";

const CUSTOMER = { id: 3, name: "Ayşe Yılmaz", role: "customer" };

function CurrentLocation() {
  const location = useLocation();
  return <p data-testid="location">{`${location.pathname}${location.search}`}</p>;
}

describe("NavBar", () => {
  test("shows Log in and Register to a guest, keeping the current page as next", () => {
    renderWithProviders(<NavBar />, { route: "/products?q=milk" });

    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute(
      "href",
      "/login?next=%2Fproducts%3Fq%3Dmilk",
    );
    expect(screen.getByRole("link", { name: "Register" })).toBeInTheDocument();
  });

  test("shows the account menu with the first name and logs out", async () => {
    const auth = createAuth({ user: CUSTOMER, logout: vi.fn().mockResolvedValue() });
    renderWithProviders(<NavBar />, { auth });

    expect(screen.queryByRole("link", { name: "Log in" })).not.toBeInTheDocument();
    const toggle = screen.getByRole("button", { name: /account menu for ayşe/i });
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "My account" })).toHaveAttribute("href", "/account");

    await userEvent.click(screen.getByRole("button", { name: "Log out" }));
    expect(auth.logout).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("You have been logged out.")).toBeInTheDocument();
  });

  test("closes the account menu with Escape", async () => {
    renderWithProviders(<NavBar />, { auth: createAuth({ user: CUSTOMER }) });

    await userEvent.click(screen.getByRole("button", { name: /account menu/i }));
    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("button", { name: "Log out" })).not.toBeInTheDocument();
  });

  test("opens and closes the phone menu", async () => {
    renderWithProviders(<NavBar />);
    const toggle = screen.getByRole("button", { name: "Menu" });

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(toggle).toHaveTextContent("Close");

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  test("search opens the product list with the trimmed query", async () => {
    renderWithProviders(
      <>
        <NavBar />
        <CurrentLocation />
      </>,
    );

    await userEvent.type(screen.getByRole("searchbox", { name: "Search products" }), " milk {Enter}");

    expect(screen.getByTestId("location")).toHaveTextContent("/products?q=milk");
  });
});
