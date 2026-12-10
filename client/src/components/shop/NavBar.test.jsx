import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router";
import { act } from "react";
import { describe, expect, test, vi } from "vitest";
import { useCartStore } from "../../store/cartStore.js";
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

  test("the cart badge shows the number of products in the cart", () => {
    useCartStore.setState({ items: [] });
    renderWithProviders(<NavBar />);
    const cartLink = screen.getByRole("link", { name: /^Cart/ });
    expect(cartLink).toHaveAccessibleName("Cart");

    act(() => {
      useCartStore.getState().add({ id: 4, name: "Bread", price: 1500, discountPrice: null, stock: 9 }, 3);
      useCartStore.getState().add({ id: 5, name: "Eggs", price: 6000, discountPrice: null, stock: 9 });
    });
    expect(cartLink).toHaveAccessibleName("Cart, 2 products");

    act(() => useCartStore.getState().remove(5));
    expect(cartLink).toHaveAccessibleName("Cart, 1 product");
    useCartStore.setState({ items: [] });
  });
});
