import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { createCoupon, listCoupons, setCouponActive, updateCoupon } from "../../api/admin/coupons.js";
import { ApiError } from "../../api/http.js";
import { renderWithProviders } from "../../test/renderWithProviders.jsx";
import CouponsPage from "./CouponsPage.jsx";
import { endOfDayIso } from "./coupons/couponFormValues.js";

vi.mock("../../api/admin/coupons.js", () => ({
  listCoupons: vi.fn(),
  createCoupon: vi.fn(),
  updateCoupon: vi.fn(),
  setCouponActive: vi.fn(),
}));

const WELCOME = {
  id: 2,
  code: "WELCOME10",
  type: "percent",
  value: 10,
  minOrder: 15000,
  expiresAt: "2099-12-31T20:59:59.000Z",
  isActive: true,
  createdAt: "2026-12-01T09:00:00.000Z",
};
const SUMMER = {
  id: 1,
  code: "SUMMER25",
  type: "fixed",
  value: 2500,
  minOrder: 0,
  expiresAt: "2020-08-31T20:59:59.000Z",
  isActive: false,
  createdAt: "2020-06-01T09:00:00.000Z",
};

async function renderPage() {
  renderWithProviders(<CouponsPage />);
  await screen.findByText("WELCOME10");
}

async function openNewCoupon() {
  await renderPage();
  await userEvent.click(screen.getByRole("button", { name: "New coupon" }));
  return screen.getByRole("dialog", { name: "New coupon" });
}

async function fillValidCoupon(dialog) {
  await userEvent.type(within(dialog).getByLabelText(/^code/i), "spring15");
  await userEvent.type(within(dialog).getByLabelText(/^discount \(%\)/i), "15");
  fireEvent.change(within(dialog).getByLabelText(/^last day/i), { target: { value: "2099-05-31" } });
}

beforeEach(() => {
  vi.resetAllMocks();
  listCoupons.mockResolvedValue({ data: [WELCOME, SUMMER] });
});

describe("CouponsPage: list", () => {
  test("shows value, minimum, last day and status in words", async () => {
    await renderPage();

    const welcomeRow = screen.getByText("WELCOME10").closest("tr");
    expect(within(welcomeRow).getByText("10%")).toBeInTheDocument();
    expect(within(welcomeRow).getByText("₺150,00")).toBeInTheDocument();
    expect(within(welcomeRow).getByText("Active")).toBeInTheDocument();
    expect(within(welcomeRow).queryByText("Expired")).not.toBeInTheDocument();

    const summerRow = screen.getByText("SUMMER25").closest("tr");
    expect(within(summerRow).getByText("Fixed amount off")).toBeInTheDocument();
    expect(within(summerRow).getByText("₺25,00")).toBeInTheDocument();
    expect(within(summerRow).getByText("None")).toBeInTheDocument();
    expect(within(summerRow).getByText("Expired")).toBeInTheDocument();
    expect(within(summerRow).getByText("Inactive")).toBeInTheDocument();
  });

  test("shows an empty message without coupons", async () => {
    listCoupons.mockResolvedValue({ data: [] });
    renderWithProviders(<CouponsPage />);

    expect(await screen.findByText(/No coupons yet/)).toBeInTheDocument();
  });

  test("shows the load error and retries", async () => {
    listCoupons.mockRejectedValueOnce(
      new ApiError({ status: 500, code: "INTERNAL_ERROR", message: "Server problem." }),
    );
    renderWithProviders(<CouponsPage />);

    expect(await screen.findByText("Server problem.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("WELCOME10")).toBeInTheDocument();
  });
});

describe("CouponsPage: create and edit", () => {
  test("creates a percent coupon and refreshes the list", async () => {
    createCoupon.mockResolvedValue({ ...WELCOME, id: 3, code: "SPRING15" });
    const dialog = await openNewCoupon();
    expect(within(dialog).getByLabelText(/^code/i)).toHaveFocus();

    await fillValidCoupon(dialog);
    await userEvent.click(screen.getByRole("button", { name: "Create coupon" }));

    expect(createCoupon).toHaveBeenCalledWith({
      code: "SPRING15",
      type: "percent",
      value: 15,
      minOrder: 0,
      expiresAt: endOfDayIso("2099-05-31"),
      isActive: true,
    });
    expect(await screen.findByText("SPRING15 was created.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(listCoupons).toHaveBeenCalledTimes(2));
  });

  test("switches the value field to lira for a fixed coupon", async () => {
    createCoupon.mockResolvedValue({ ...SUMMER, id: 3, code: "SPRING15" });
    const dialog = await openNewCoupon();

    await userEvent.selectOptions(within(dialog).getByLabelText(/^type/i), "fixed");
    await userEvent.type(within(dialog).getByLabelText(/^code/i), "spring15");
    await userEvent.type(within(dialog).getByLabelText(/^discount \(₺\)/i), "25,50");
    fireEvent.change(within(dialog).getByLabelText(/^last day/i), { target: { value: "2099-05-31" } });
    await userEvent.click(screen.getByRole("button", { name: "Create coupon" }));

    expect(createCoupon).toHaveBeenCalledWith(expect.objectContaining({ type: "fixed", value: 2550 }));
  });

  test("shows the client errors and focuses the first one", async () => {
    const dialog = await openNewCoupon();

    await userEvent.type(within(dialog).getByLabelText(/^discount/i), "95");
    await userEvent.click(screen.getByRole("button", { name: "Create coupon" }));

    expect(within(dialog).getByText("Code must be 3 to 20 letters or digits.")).toBeInTheDocument();
    expect(within(dialog).getByText("Enter a whole percent from 1 to 90.")).toBeInTheDocument();
    expect(within(dialog).getByText("Choose the last day the coupon can be used.")).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/^code/i)).toHaveFocus();
    expect(createCoupon).not.toHaveBeenCalled();
  });

  test("shows a used code under the field and keeps the dialog open", async () => {
    createCoupon.mockRejectedValue(
      new ApiError({ status: 409, code: "COUPON_EXISTS", message: "A coupon with this code already exists." }),
    );
    const dialog = await openNewCoupon();

    await fillValidCoupon(dialog);
    await userEvent.click(screen.getByRole("button", { name: "Create coupon" }));

    expect(await within(dialog).findByText("A coupon with this code already exists.")).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/^code/i)).toHaveAttribute("aria-invalid", "true");
    expect(within(dialog).getByText("Please check the marked fields.")).toBeInTheDocument();
  });

  test("shows other save errors on top of the form", async () => {
    createCoupon.mockRejectedValue(
      new ApiError({ status: 0, code: "NETWORK_ERROR", message: "Could not reach the server." }),
    );
    const dialog = await openNewCoupon();

    await fillValidCoupon(dialog);
    await userEvent.click(screen.getByRole("button", { name: "Create coupon" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Could not reach the server.");
  });

  test("edits a coupon with its values filled in", async () => {
    updateCoupon.mockResolvedValue({ ...WELCOME, value: 20 });
    await renderPage();

    await userEvent.click(screen.getByRole("button", { name: "Edit WELCOME10" }));
    const dialog = screen.getByRole("dialog", { name: "Edit WELCOME10" });
    const valueInput = within(dialog).getByLabelText(/^discount \(%\)/i);
    expect(valueInput).toHaveValue("10");
    expect(within(dialog).getByLabelText(/^minimum order/i)).toHaveValue("150.00");
    await userEvent.clear(valueInput);
    await userEvent.type(valueInput, "20");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(updateCoupon).toHaveBeenCalledWith(
      2,
      expect.objectContaining({ code: "WELCOME10", value: 20, minOrder: 15000 }),
    );
    expect(await screen.findByText("WELCOME10 was saved.")).toBeInTheDocument();
  });
});

describe("CouponsPage: activate and deactivate", () => {
  test("deactivates an active coupon", async () => {
    setCouponActive.mockResolvedValue({ ...WELCOME, isActive: false });
    await renderPage();

    await userEvent.click(screen.getByRole("button", { name: "Deactivate WELCOME10" }));

    expect(setCouponActive).toHaveBeenCalledWith(WELCOME, false);
    expect(await screen.findByText("WELCOME10 was deactivated.")).toBeInTheDocument();
    await waitFor(() => expect(listCoupons).toHaveBeenCalledTimes(2));
  });

  test("activates an inactive coupon and reports errors", async () => {
    setCouponActive.mockRejectedValue(
      new ApiError({ status: 500, code: "INTERNAL_ERROR", message: "Server problem." }),
    );
    await renderPage();

    await userEvent.click(screen.getByRole("button", { name: "Activate SUMMER25" }));

    expect(setCouponActive).toHaveBeenCalledWith(SUMMER, true);
    expect(await screen.findByText("Server problem.")).toBeInTheDocument();
  });
});
