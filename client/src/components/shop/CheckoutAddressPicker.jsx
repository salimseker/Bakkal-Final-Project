// Step 1 of checkout: pick a saved address (radio buttons, the default is
// chosen first) or add a new one inline, which is then picked. Without any
// saved address the form is shown right away.

import { useState } from "react";
import { MAX_ADDRESSES_PER_USER } from "../../utils/constants.js";
import { Button, ErrorMessage, Spinner } from "../ui/index.js";
import { AddressLines } from "./AddressCard.jsx";
import AddressForm from "./AddressForm.jsx";
import "./CheckoutAddressPicker.css";

function AddressOption({ address, isSelected, onSelect }) {
  return (
    <label className={isSelected ? "address-option address-option--selected" : "address-option"}>
      <input
        type="radio"
        name="addressId"
        value={address.id}
        checked={isSelected}
        onChange={() => onSelect(address.id)}
      />
      <span className="address-option__text">
        <span className="address-option__title">
          {address.title}
          {address.isDefault && " "}
          {address.isDefault && <span className="address-option__default">(default)</span>}
        </span>
        <AddressLines address={address} />
      </span>
    </label>
  );
}

export default function CheckoutAddressPicker({
  addresses,
  hasLoaded,
  error,
  selectedId,
  validationError,
  onRetry,
  onSelect,
  onCreate,
}) {
  const [isAdding, setIsAdding] = useState(false);
  const isFull = addresses.length >= MAX_ADDRESSES_PER_USER;
  const showForm = hasLoaded && (isAdding || addresses.length === 0);

  async function handleCreate(fields) {
    await onCreate(fields);
    setIsAdding(false);
  }

  return (
    <fieldset className="checkout-step">
      <legend className="checkout-step__title">1. Delivery address</legend>

      {error && <ErrorMessage title="Could not load your addresses" message={error.message} onRetry={onRetry} />}
      {!hasLoaded && !error && <Spinner label="Loading your addresses…" />}

      {addresses.length > 0 && (
        <div className="checkout-address__options">
          {addresses.map((address) => (
            <AddressOption
              key={address.id}
              address={address}
              isSelected={address.id === selectedId}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
      {validationError && (
        <p className="checkout-step__error" role="alert">
          {validationError}
        </p>
      )}

      {showForm && (
        <AddressForm
          title={addresses.length === 0 ? "Where should we deliver?" : "New address"}
          submitLabel="Save and use this address"
          onSubmit={handleCreate}
          onCancel={addresses.length > 0 ? () => setIsAdding(false) : undefined}
        />
      )}
      {hasLoaded && !showForm && !isFull && (
        <Button variant="secondary" size="sm" className="checkout-address__add" onClick={() => setIsAdding(true)}>
          + Add a new address
        </Button>
      )}
      {hasLoaded && !showForm && isFull && (
        <p className="checkout-step__note">
          You have {MAX_ADDRESSES_PER_USER} saved addresses, the most allowed. Manage them on your account page.
        </p>
      )}
    </fieldset>
  );
}
