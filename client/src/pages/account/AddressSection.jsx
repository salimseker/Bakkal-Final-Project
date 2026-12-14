// "Addresses" card of the account page: the saved addresses with Edit, Delete
// (asks first) and Make default, plus an "Add address" form. A customer can
// keep at most 5 addresses; at the limit the page says so instead of offering
// the form.

import { useRef, useState } from "react";
import AddressCard from "../../components/shop/AddressCard.jsx";
import AddressForm from "../../components/shop/AddressForm.jsx";
import { Button, Card, ConfirmDialog, ErrorMessage, Spinner } from "../../components/ui/index.js";
import { useAddresses } from "../../hooks/useAddresses.js";
import { useToast } from "../../hooks/useToast.js";
import { MAX_ADDRESSES_PER_USER } from "../../utils/constants.js";

const ADD_MODE = "add";

function AddressList({ addresses, editingId, busyId, onEdit, onDelete, onMakeDefault, renderEditForm }) {
  return (
    <ul className="address-section__list">
      {addresses.map((address) => (
        <li key={address.id}>
          {editingId === address.id ? (
            renderEditForm(address)
          ) : (
            <AddressCard
              address={address}
              actions={
                <>
                  <Button variant="secondary" size="sm" onClick={() => onEdit(address)}>
                    Edit{" "}
                    <span className="visually-hidden">{address.title}</span>
                  </Button>
                  {!address.isDefault && (
                    <Button
                      variant="ghost"
                      size="sm"
                      isLoading={busyId === address.id}
                      onClick={() => onMakeDefault(address)}
                    >
                      Make default{" "}
                      <span className="visually-hidden">({address.title})</span>
                    </Button>
                  )}
                  <Button variant="ghost" size="sm" onClick={() => onDelete(address)}>
                    Delete{" "}
                    <span className="visually-hidden">{address.title}</span>
                  </Button>
                </>
              }
            />
          )}
        </li>
      ))}
    </ul>
  );
}

export default function AddressSection() {
  const toast = useToast();
  const { addresses, hasLoaded, error, reload, create, update, remove, makeDefault } = useAddresses();
  const [mode, setMode] = useState(null); // null | "add" | address id being edited
  const [busyId, setBusyId] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const titleRef = useRef(null);

  const isFull = addresses.length >= MAX_ADDRESSES_PER_USER;

  function closeForm() {
    setMode(null);
    titleRef.current?.focus();
  }

  async function handleCreate(fields) {
    await create(fields);
    toast.success(`Address "${fields.title}" was added.`);
    closeForm();
  }

  async function handleUpdate(id, fields) {
    await update(id, fields);
    toast.success(`Address "${fields.title}" was saved.`);
    closeForm();
  }

  async function handleMakeDefault(address) {
    setBusyId(address.id);
    try {
      await makeDefault(address);
      toast.success(`"${address.title}" is now your default address.`);
    } catch (failure) {
      toast.error(failure.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete() {
    setIsDeleting(true);
    try {
      await remove(toDelete.id);
      toast.success(`Address "${toDelete.title}" was deleted.`);
      setToDelete(null);
      titleRef.current?.focus();
    } catch (failure) {
      toast.error(failure.message);
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <Card as="section" padding="lg" className="account-page__card address-section" aria-labelledby="addresses-title">
      <div className="address-section__header">
        <h2 id="addresses-title" className="account-page__card-title" ref={titleRef} tabIndex={-1}>
          Addresses
        </h2>
        {hasLoaded && (
          <p className="account-page__readonly">
            {addresses.length} of {MAX_ADDRESSES_PER_USER} saved
          </p>
        )}
      </div>

      {error && <ErrorMessage title="Could not load your addresses" message={error.message} onRetry={reload} />}
      {!hasLoaded && !error && <Spinner label="Loading your addresses…" />}

      {hasLoaded && addresses.length === 0 && mode !== ADD_MODE && (
        <p className="account-page__readonly">You have no saved addresses yet.</p>
      )}

      {hasLoaded && (
        <AddressList
          addresses={addresses}
          editingId={mode}
          busyId={busyId}
          onEdit={(address) => setMode(address.id)}
          onDelete={setToDelete}
          onMakeDefault={handleMakeDefault}
          renderEditForm={(address) => (
            <AddressForm
              address={address}
              title={`Edit "${address.title}"`}
              canChooseDefault={!address.isDefault}
              onSubmit={(fields) => handleUpdate(address.id, fields)}
              onCancel={closeForm}
            />
          )}
        />
      )}

      {hasLoaded && mode === ADD_MODE && (
        <AddressForm title="New address" submitLabel="Add address" onSubmit={handleCreate} onCancel={closeForm} />
      )}

      {hasLoaded && mode === null && !isFull && (
        <Button variant="secondary" className="address-section__add" onClick={() => setMode(ADD_MODE)}>
          + Add address
        </Button>
      )}
      {hasLoaded && isFull && (
        <p className="address-section__limit" role="note">
          You have saved the most addresses ({MAX_ADDRESSES_PER_USER}). Delete one to add a new one.
        </p>
      )}

      <ConfirmDialog
        isOpen={toDelete !== null}
        title="Delete this address?"
        message={toDelete ? `"${toDelete.title}" will be removed from your addresses.` : ""}
        confirmLabel="Delete address"
        cancelLabel="Keep it"
        isConfirming={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
      />
    </Card>
  );
}
