// Add / edit form for a delivery address, used on the account page and inline
// at checkout. It checks the fields first, then calls onSubmit with the
// trimmed values; onSubmit should throw the ApiError when the server says no,
// and the form shows its field errors or message.
//   <AddressForm submitLabel="Save address" onSubmit={save} onCancel={close} />
//   <AddressForm address={existing} canChooseDefault={!existing.isDefault} ... />

import { useId, useState } from "react";
import { fieldErrorsOf } from "../../api/http.js";
import { cleanAddress, validateAddress } from "../../utils/addressValidation.js";
import { ADDRESS_LIMITS } from "../../utils/constants.js";
import { Button, ErrorMessage, Field } from "../ui/index.js";
import "./AddressForm.css";

const EMPTY_ADDRESS = Object.freeze({
  title: "",
  city: "",
  district: "",
  fullAddress: "",
  isDefault: false,
});

function initialValues(address) {
  if (!address) return EMPTY_ADDRESS;
  const { title, city, district, fullAddress, isDefault } = address;
  return { title, city, district, fullAddress, isDefault };
}

export default function AddressForm({
  address = null,
  title,
  submitLabel = "Save address",
  canChooseDefault = true,
  onSubmit,
  onCancel,
}) {
  const titleId = useId();
  const [form, setForm] = useState(() => initialValues(address));
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  function handleChange(event) {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSaving) return;

    const errors = validateAddress(form);
    setFieldErrors(errors);
    setFormError(null);
    if (Object.keys(errors).length > 0) return;

    setIsSaving(true);
    try {
      await onSubmit(cleanAddress(form));
    } catch (error) {
      const serverErrors = fieldErrorsOf(error);
      setFieldErrors(serverErrors);
      setFormError(Object.keys(serverErrors).length > 0 ? null : error.message);
      setIsSaving(false);
    }
  }

  return (
    <form className="address-form" onSubmit={handleSubmit} aria-labelledby={title ? titleId : undefined} noValidate>
      {title && (
        <h3 id={titleId} className="address-form__title">
          {title}
        </h3>
      )}
      {formError && <ErrorMessage title="Could not save the address" message={formError} />}
      <Field
        label="Title"
        name="title"
        placeholder="Home, Work …"
        maxLength={ADDRESS_LIMITS.title.max}
        value={form.title}
        onChange={handleChange}
        error={fieldErrors.title}
        required
      />
      <div className="address-form__row">
        <Field
          label="City"
          name="city"
          autoComplete="address-level1"
          maxLength={ADDRESS_LIMITS.city.max}
          value={form.city}
          onChange={handleChange}
          error={fieldErrors.city}
          required
        />
        <Field
          label="District"
          name="district"
          autoComplete="address-level2"
          maxLength={ADDRESS_LIMITS.district.max}
          value={form.district}
          onChange={handleChange}
          error={fieldErrors.district}
          required
        />
      </div>
      <Field
        as="textarea"
        label="Address"
        name="fullAddress"
        autoComplete="street-address"
        hint="Street, building and door number"
        rows={3}
        maxLength={ADDRESS_LIMITS.fullAddress.max}
        value={form.fullAddress}
        onChange={handleChange}
        error={fieldErrors.fullAddress}
        required
      />
      {canChooseDefault && (
        <label className="address-form__checkbox">
          <input type="checkbox" name="isDefault" checked={form.isDefault} onChange={handleChange} />
          Use as my default address
        </label>
      )}
      <div className="address-form__actions">
        <Button type="submit" isLoading={isSaving}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={isSaving}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
