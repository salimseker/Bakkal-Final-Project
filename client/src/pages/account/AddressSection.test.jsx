import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { renderWithProviders } from "../../test/renderWithProviders.jsx";
import { validateAddress } from "../../utils/addressValidation.js";
import AddressSection from "./AddressSection.jsx";

const HOME = {
  id: 5,
  title: "Home",
  city: "İstanbul",
  district: "Kadıköy",
  fullAddress: "Moda Cad. No: 12 D: 4",
  isDefault: true,
};
const WORK = { id: 6, title: "Work", city: "İstanbul", district: "Şişli", fullAddress: "Büyükdere Cad. No: 100", isDefault: false };

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

/**
 * A tiny address server: GET answers the current list, other requests call
 * `handle(method, url, body)`, which may change `state.addresses`.
 */
function mockAddressServer(initial, handle) {
  const state = { addresses: initial };
  const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (url, options) => {
    if (options.method === "GET") return json({ data: state.addresses });
    return handle(options.method, url, options.body ? JSON.parse(options.body) : null, state);
  });
  return { fetchMock, state };
}

function renderSection() {
  return renderWithProviders(<AddressSection />, { route: "/account" });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("validateAddress", () => {
  test("checks every field with the contract limits", () => {
    expect(validateAddress({ title: "", city: "A", district: "Kadıköy", fullAddress: "short" })).toEqual({
      title: "Title is required.",
      city: "City must be at least 2 characters.",
      fullAddress: "Address must be at least 10 characters.",
    });
    expect(validateAddress(HOME)).toEqual({});
  });
});

describe("AddressSection", () => {
  test("lists the addresses with a text Default badge", async () => {
    mockAddressServer([HOME, WORK]);
    renderSection();

    const home = await screen.findByRole("article", { name: "Address: Home" });
    expect(within(home).getByText("Default")).toBeInTheDocument();
    expect(within(home).getByText("Kadıköy / İstanbul")).toBeInTheDocument();
    expect(within(home).queryByRole("button", { name: /make default/i })).not.toBeInTheDocument();
    expect(screen.getByText("2 of 5 saved")).toBeInTheDocument();
  });

  test("adds an address after checking the fields", async () => {
    const { fetchMock } = mockAddressServer([], (method, url, body, state) => {
      const created = { id: 9, ...body, isDefault: true };
      state.addresses = [created];
      return json({ data: created }, 201);
    });
    renderSection();

    expect(await screen.findByText("You have no saved addresses yet.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "+ Add address" }));
    const form = screen.getByRole("form", { name: "New address" });

    await userEvent.click(within(form).getByRole("button", { name: "Add address" }));
    expect(within(form).getByText("Title is required.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await userEvent.type(within(form).getByLabelText(/Title/), "Home");
    await userEvent.type(within(form).getByLabelText(/City/), " İstanbul ");
    await userEvent.type(within(form).getByLabelText(/District/), "Kadıköy");
    await userEvent.type(within(form).getByLabelText(/^Address/), "Moda Cad. No: 12 D: 4");
    await userEvent.click(within(form).getByRole("button", { name: "Add address" }));

    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
      title: "Home",
      city: "İstanbul",
      district: "Kadıköy",
      fullAddress: "Moda Cad. No: 12 D: 4",
      isDefault: false,
    });
    expect(await screen.findByRole("article", { name: "Address: Home" })).toBeInTheDocument();
    expect(screen.queryByRole("form", { name: "New address" })).not.toBeInTheDocument();
  });

  test("edits an address and shows the server's field errors", async () => {
    mockAddressServer([HOME], () =>
      json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Some fields are invalid.",
            details: [{ field: "district", message: "District must be at most 40 characters." }],
          },
        },
        400,
      ),
    );
    renderSection();

    await userEvent.click(await screen.findByRole("button", { name: "Edit Home" }));
    const form = screen.getByRole("form", { name: 'Edit "Home"' });
    expect(within(form).getByLabelText(/District/)).toHaveValue("Kadıköy");
    expect(within(form).queryByLabelText("Use as my default address")).not.toBeInTheDocument();

    await userEvent.click(within(form).getByRole("button", { name: "Save address" }));
    expect(await within(form).findByText("District must be at most 40 characters.")).toBeInTheDocument();
  });

  test("makes an address the default with the full address and isDefault: true", async () => {
    const { fetchMock } = mockAddressServer([HOME, WORK], (method, url, body, state) => {
      state.addresses = [{ ...WORK, isDefault: true }, { ...HOME, isDefault: false }];
      return json({ data: { ...WORK, isDefault: true } });
    });
    renderSection();

    await userEvent.click(await screen.findByRole("button", { name: "Make default (Work)" }));

    const put = fetchMock.mock.calls.find(([, options]) => options.method === "PUT");
    expect(put[0]).toBe("/api/addresses/6");
    expect(JSON.parse(put[1].body)).toEqual({
      title: "Work",
      city: "İstanbul",
      district: "Şişli",
      fullAddress: "Büyükdere Cad. No: 100",
      isDefault: true,
    });
    const work = await screen.findByRole("article", { name: "Address: Work" });
    expect(await within(work).findByText("Default")).toBeInTheDocument();
  });

  test("deletes an address after confirming", async () => {
    const { fetchMock } = mockAddressServer([HOME, WORK], (method, url, body, state) => {
      state.addresses = [HOME];
      return new Response(null, { status: 204 });
    });
    renderSection();

    await userEvent.click(await screen.findByRole("button", { name: "Delete Work" }));
    const dialog = screen.getByRole("alertdialog", { name: "Delete this address?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete address" }));

    expect(fetchMock).toHaveBeenCalledWith("/api/addresses/6", expect.objectContaining({ method: "DELETE" }));
    expect(await screen.findByText("Address \"Work\" was deleted.")).toBeInTheDocument();
    expect(screen.queryByRole("article", { name: "Address: Work" })).not.toBeInTheDocument();
  });

  test("at 5 addresses the add button is replaced by the limit message", async () => {
    const five = [1, 2, 3, 4, 5].map((id) => ({ ...WORK, id, title: `Place ${id}`, isDefault: id === 1 }));
    mockAddressServer(five);
    renderSection();

    expect(
      await screen.findByText("You have saved the most addresses (5). Delete one to add a new one."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "+ Add address" })).not.toBeInTheDocument();
  });
});
