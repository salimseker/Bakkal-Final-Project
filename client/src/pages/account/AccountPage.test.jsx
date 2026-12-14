import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { createAuth, renderWithProviders } from "../../test/renderWithProviders.jsx";
import AccountPage from "./AccountPage.jsx";

const USER = {
  id: 3,
  name: "Ayşe Yılmaz",
  email: "ayse@example.com",
  phone: "05321234567",
  role: "customer",
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

/**
 * Answers GET /api/addresses with `addresses` and every other request with
 * `answer()`. Returns the mock and a helper for the calls to one path.
 */
function mockServer(answer = () => json({}, 500), addresses = []) {
  const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (url, options = {}) =>
    url === "/api/addresses" && (options.method ?? "GET") === "GET" ? json({ data: addresses }) : answer(url, options),
  );
  const callsTo = (path) => fetchMock.mock.calls.filter(([url]) => url === path);
  return { fetchMock, callsTo };
}

function renderAccount() {
  const auth = createAuth({ user: USER });
  renderWithProviders(<AccountPage />, { route: "/account", auth });
  return auth;
}

const profileCard = () => screen.getByRole("region", { name: "Your details" });
const passwordCard = () => screen.getByRole("region", { name: "Change password" });

afterEach(() => {
  vi.restoreAllMocks();
});

describe("AccountPage profile", () => {
  test("saves the name and phone and updates the logged-in user", async () => {
    const updated = { ...USER, name: "Ayşe Kaya", phone: "05559876543" };
    const { fetchMock, callsTo } = mockServer(() => json({ data: updated }));
    const auth = renderAccount();
    const card = profileCard();

    expect(within(card).getByText("ayse@example.com")).toBeInTheDocument();
    const save = within(card).getByRole("button", { name: "Save details" });
    expect(save).toBeDisabled();

    await userEvent.clear(within(card).getByLabelText(/Full name/));
    await userEvent.type(within(card).getByLabelText(/Full name/), " Ayşe Kaya ");
    await userEvent.clear(within(card).getByLabelText(/Mobile phone/));
    await userEvent.type(within(card).getByLabelText(/Mobile phone/), "05559876543");
    await userEvent.click(save);

    expect(fetchMock).toHaveBeenCalledWith("/api/auth/me", expect.objectContaining({ method: "PATCH" }));
    expect(JSON.parse(callsTo("/api/auth/me")[0][1].body)).toEqual({ name: "Ayşe Kaya", phone: "05559876543" });
    expect(auth.setUser).toHaveBeenCalledWith(updated);
    expect(await screen.findByText("Your details were saved.")).toBeInTheDocument();
  });

  test("checks the fields before sending", async () => {
    const { callsTo } = mockServer();
    renderAccount();
    const card = profileCard();

    await userEvent.clear(within(card).getByLabelText(/Mobile phone/));
    await userEvent.type(within(card).getByLabelText(/Mobile phone/), "1234");
    await userEvent.click(within(card).getByRole("button", { name: "Save details" }));

    expect(within(card).getByText("Enter an 11-digit mobile number starting with 05.")).toBeInTheDocument();
    expect(callsTo("/api/auth/me")).toHaveLength(0);
  });
});

describe("AccountPage password", () => {
  async function fillPassword(card, { current = "oldPass123", next = "newPass456", repeat = next } = {}) {
    await userEvent.type(within(card).getByLabelText(/Current password/), current);
    await userEvent.type(within(card).getByLabelText(/^New password/), next);
    await userEvent.type(within(card).getByLabelText(/Repeat new password/), repeat);
    await userEvent.click(within(card).getByRole("button", { name: "Change password" }));
  }

  test("changes the password and clears the form", async () => {
    const { fetchMock, callsTo } = mockServer(() => new Response(null, { status: 204 }));
    renderAccount();
    const card = passwordCard();

    await fillPassword(card);

    expect(fetchMock).toHaveBeenCalledWith("/api/auth/me/password", expect.objectContaining({ method: "PUT" }));
    expect(JSON.parse(callsTo("/api/auth/me/password")[0][1].body)).toEqual({
      currentPassword: "oldPass123",
      newPassword: "newPass456",
    });
    expect(await screen.findByText("Your password was changed.")).toBeInTheDocument();
    expect(within(card).getByLabelText(/Current password/)).toHaveValue("");
  });

  test("a wrong current password is shown under that field", async () => {
    mockServer(() =>
      json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Some fields are invalid.",
            details: [{ field: "currentPassword", message: "Current password is wrong." }],
          },
        },
        400,
      ),
    );
    renderAccount();
    const card = passwordCard();

    await fillPassword(card);

    expect(await within(card).findByText("Current password is wrong.")).toBeInTheDocument();
    expect(within(card).getByLabelText(/Current password/)).toHaveAttribute("aria-invalid", "true");
  });

  test("the new passwords must match and follow the rules", async () => {
    const { callsTo } = mockServer();
    renderAccount();
    const card = passwordCard();

    await fillPassword(card, { next: "short", repeat: "other" });

    expect(within(card).getByText("Password must be at least 8 characters.")).toBeInTheDocument();
    expect(within(card).getByText("Passwords do not match.")).toBeInTheDocument();
    expect(callsTo("/api/auth/me/password")).toHaveLength(0);
  });
});
