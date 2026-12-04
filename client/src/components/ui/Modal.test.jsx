import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, test, vi } from "vitest";
import ConfirmDialog from "./ConfirmDialog.jsx";
import Modal from "./Modal.jsx";

function ModalHarness({ onClose = () => {} }) {
  const [isOpen, setIsOpen] = useState(false);
  const close = () => {
    onClose();
    setIsOpen(false);
  };

  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)}>
        Open
      </button>
      <Modal isOpen={isOpen} onClose={close} title="New category" footer={<button type="button">Save</button>}>
        <input aria-label="Name" data-autofocus />
      </Modal>
    </>
  );
}

describe("Modal", () => {
  test("renders nothing while closed", () => {
    render(<Modal isOpen={false} onClose={() => {}} title="Hidden" />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  test("opens as a labelled modal dialog and focuses the data-autofocus element", async () => {
    render(<ModalHarness />);

    await userEvent.click(screen.getByRole("button", { name: "Open" }));

    const dialog = screen.getByRole("dialog", { name: "New category" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screen.getByLabelText("Name")).toHaveFocus();
    expect(document.body.style.overflow).toBe("hidden");
  });

  test("closes on Esc and returns focus to the opener", async () => {
    const handleClose = vi.fn();
    render(<ModalHarness onClose={handleClose} />);
    const opener = screen.getByRole("button", { name: "Open" });

    await userEvent.click(opener);
    await userEvent.keyboard("{Escape}");

    expect(handleClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
    expect(document.body.style.overflow).toBe("");
  });

  test("closes on the close button and on a backdrop click, not on a click inside", async () => {
    const handleClose = vi.fn();
    render(
      <Modal isOpen onClose={handleClose} title="Details">
        <p>Body text</p>
      </Modal>,
    );

    await userEvent.click(screen.getByText("Body text"));
    expect(handleClose).not.toHaveBeenCalled();

    await userEvent.click(document.querySelector(".modal-backdrop"));
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(handleClose).toHaveBeenCalledTimes(2);
  });

  test("keeps Tab focus inside the dialog", async () => {
    render(<ModalHarness />);
    await userEvent.click(screen.getByRole("button", { name: "Open" }));

    // Order inside the dialog: Close, Name, Save. Tab from Save wraps to Close.
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Save" })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(screen.getByRole("button", { name: "Save" })).toHaveFocus();
  });
});

describe("ConfirmDialog", () => {
  function renderConfirm(props = {}) {
    const handlers = { onConfirm: vi.fn(), onCancel: vi.fn() };
    render(
      <ConfirmDialog
        isOpen
        title="Delete product?"
        message="This cannot be undone."
        confirmLabel="Delete"
        {...handlers}
        {...props}
      />,
    );
    return handlers;
  }

  test("is an alert dialog described by its message, with Cancel focused", () => {
    renderConfirm();

    const dialog = screen.getByRole("alertdialog", { name: "Delete product?" });
    expect(dialog).toHaveAccessibleDescription("This cannot be undone.");
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
  });

  test("calls onConfirm and onCancel", async () => {
    const { onConfirm, onCancel } = renderConfirm();

    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  test("cannot be closed while confirming", async () => {
    const { onCancel } = renderConfirm({ isConfirming: true });

    await userEvent.keyboard("{Escape}");

    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
  });
});
