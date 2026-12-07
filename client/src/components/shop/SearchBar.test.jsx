// fireEvent instead of user-event: user-event waits on timers, which hangs
// with the fake timers these debounce tests need.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter, useLocation, useNavigationType } from "react-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { SEARCH_DEBOUNCE_MS } from "../../utils/constants.js";
import SearchBar from "./SearchBar.jsx";

function CurrentLocation() {
  const location = useLocation();
  const navigationType = useNavigationType();
  return (
    <>
      <p data-testid="location">{`${location.pathname}${location.search}`}</p>
      <p data-testid="navigation-type">{navigationType}</p>
    </>
  );
}

function renderSearchBar(route = "/") {
  render(
    <MemoryRouter initialEntries={[route]}>
      <SearchBar />
      <CurrentLocation />
      <Link to="/products?q=tea">Tea link</Link>
      <Link to="/orders">Orders link</Link>
    </MemoryRouter>,
  );
  return screen.getByRole("searchbox", { name: "Search products" });
}

function typeInto(input, value) {
  fireEvent.change(input, { target: { value } });
}

function wait(ms) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function currentLocation() {
  return screen.getByTestId("location").textContent;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("SearchBar", () => {
  test("opens the product list once the user stops typing", () => {
    const input = renderSearchBar();

    typeInto(input, "mi");
    wait(SEARCH_DEBOUNCE_MS - 50);
    typeInto(input, "milk");
    wait(SEARCH_DEBOUNCE_MS - 1);
    expect(currentLocation()).toBe("/");

    wait(1);
    expect(currentLocation()).toBe("/products?q=milk");
    expect(screen.getByTestId("navigation-type")).toHaveTextContent("PUSH");
    expect(input).toHaveValue("milk");
  });

  test("the Search button searches at once with the trimmed text", () => {
    const input = renderSearchBar();

    typeInto(input, "  white cheese ");
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(currentLocation()).toBe("/products?q=white%20cheese");
    wait(SEARCH_DEBOUNCE_MS);
    expect(currentLocation()).toBe("/products?q=white%20cheese");
  });

  test("replaces the history entry while typing on the product list", () => {
    const input = renderSearchBar("/products");

    typeInto(input, "tea");
    wait(SEARCH_DEBOUNCE_MS);

    expect(currentLocation()).toBe("/products?q=tea");
    expect(screen.getByTestId("navigation-type")).toHaveTextContent("REPLACE");
  });

  test("keeps a trailing space while the user is still typing", () => {
    const input = renderSearchBar("/products");

    typeInto(input, "green ");
    wait(SEARCH_DEBOUNCE_MS);

    expect(currentLocation()).toBe("/products?q=green");
    expect(input).toHaveValue("green ");
  });

  test("clearing the box on the list removes the search", () => {
    const input = renderSearchBar("/products?q=milk");
    expect(input).toHaveValue("milk");

    typeInto(input, "");
    wait(SEARCH_DEBOUNCE_MS);

    expect(currentLocation()).toBe("/products");
  });

  test("follows the URL when it changes elsewhere", () => {
    const input = renderSearchBar("/products?q=milk");

    fireEvent.click(screen.getByRole("link", { name: "Tea link" }));
    expect(input).toHaveValue("tea");

    fireEvent.click(screen.getByRole("link", { name: "Orders link" }));
    expect(input).toHaveValue("");
  });

  test("drops a pending search when the user follows a link", () => {
    const input = renderSearchBar();

    typeInto(input, "milk");
    fireEvent.click(screen.getByRole("link", { name: "Orders link" }));
    wait(SEARCH_DEBOUNCE_MS);

    expect(currentLocation()).toBe("/orders");
  });

  test("does not navigate for text that is only spaces", () => {
    const input = renderSearchBar();

    typeInto(input, "   ");
    wait(SEARCH_DEBOUNCE_MS);

    expect(currentLocation()).toBe("/");
  });
});
