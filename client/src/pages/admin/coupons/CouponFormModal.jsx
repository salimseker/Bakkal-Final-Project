// Dialog to create a coupon, or to edit one when `coupon` is given. Mount it
// only while it is open, so every opening starts with fresh values.
//   {form.isOpen && <CouponFormModal coupon={coupon} onClose={close} onSaved={handleSaved} />}

import { useId, useRef, useState } from "react";
import { createCoupon, updateCoupon } from "../../../api/admin/coupons.js";
import { fieldErrorsOf } from "../../../api/http.js";
import { Button, ErrorMessage, Field, Modal } from "../../../components/ui/index.js";
import {
  COUPON_CODE_MAX_LENGTH,
  COUPON_FIELD_ORDER,
  COUPON_TYPE_LABELS,
  EMPTY_COUPON_FORM,
  MAX_PERCENT,
  couponToFormValues,
  formValuesToPayload,
  toDateInputValue,
  validateCouponForm,
} from "./couponFormValues.js";

const SAVE_ERROR_TITLE = "Could not save the coupon";
const CHECK_FIELDS_MESSAGE = "Please check the marked fields.";

const VALUE_FIELD = Object.freeze({
  percent: { label: "Discount (%)", hint: `Whole percent, 1 to ${MAX_PERCENT}`, inputMode: "numeric" },
  fixed: { label: "Discount (₺)", hint: "Taken off the subtotal, never more than the subtotal", inputMode: "decimal" },
});

// The server calls the expiry "expiresAt"; the form shows it as a day.
function serverFieldErrors(error) {
  if (error.code === "COUPON_EXISTS") return { code: error.message };
  const { expiresAt, ...fields } = fieldErrorsOf(error);
  return expiresAt ? { ...fields, expiresOn: expiresAt } : fields;
}

export default function CouponFormModal({ coupon = null, onClose, onSaved }) {
  const formId = useId();
  const formRef = useRef(null);
  const [values, setValues] = useState(() => (coupon ? couponToFormValues(coupon) : EMPTY_COUPON_FORM));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const isEditing = coupon !== null;
  // Fixed when the dialog opens: the earliest last day a new coupon can have.
  const [today] = useState(() => toDateInputValue(new Date()));
  const valueField = VALUE_FIELD[values.type];

  function handleChange(event) {
    const { name, type, value, checked } = event.target;
    setValues((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
    setErrors((current) => ({ ...current, [name]: undefined, ...(name === "type" && { value: undefined }) }));
  }

  function showErrors(nextErrors) {
    setErrors(nextErrors);
    const firstField = COUPON_FIELD_ORDER.find((field) => nextErrors[field]);
    formRef.current?.elements.namedItem(firstField)?.focus();
  }

  function handleClose() {
    if (!isSaving) onClose();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSaving) return;

    setFormError(null);
    const clientErrors = validateCouponForm(values, { isNew: !isEditing, today });
    if (Object.keys(clientErrors).length > 0) {
      showErrors(clientErrors);
      return;
    }

    const payload = formValuesToPayload(values);
    setIsSaving(true);
    try {
      onSaved(isEditing ? await updateCoupon(coupon.id, payload) : await createCoupon(payload));
    } catch (error) {
      setIsSaving(false);
      const fields = serverFieldErrors(error);
      const hasFieldErrors = Object.keys(fields).length > 0;
      if (hasFieldErrors) showErrors(fields);
      setFormError(hasFieldErrors ? CHECK_FIELDS_MESSAGE : error.message);
    }
  }

  return (
    <Modal
      isOpen
      onClose={handleClose}
      title={isEditing ? `Edit ${coupon.code}` : "New coupon"}
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} isLoading={isSaving}>
            {isEditing ? "Save changes" : "Create coupon"}
          </Button>
        </>
      }
    >
      <form id={formId} ref={formRef} className="coupon-form" onSubmit={handleSubmit} noValidate>
        {formError && <ErrorMessage title={SAVE_ERROR_TITLE} message={formError} className="coupon-form__wide" />}
        <Field
          label="Code"
          name="code"
          value={values.code}
          onChange={handleChange}
          error={errors.code}
          maxLength={COUPON_CODE_MAX_LENGTH}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          hint="3 to 20 letters or digits, saved in capitals"
          className="coupon-form__wide"
          required
          data-autofocus
        />
        <Field
          as="select"
          label="Type"
          name="type"
          value={values.type}
          onChange={handleChange}
          error={errors.type}
          required
        >
          {Object.entries(COUPON_TYPE_LABELS).map(([type, label]) => (
            <option key={type} value={type}>
              {label}
            </option>
          ))}
        </Field>
        <Field
          label={valueField.label}
          name="value"
          value={values.value}
          onChange={handleChange}
          error={errors.value}
          inputMode={valueField.inputMode}
          autoComplete="off"
          hint={valueField.hint}
          required
        />
        <Field
          label="Minimum order (₺)"
          name="minOrder"
          value={values.minOrder}
          onChange={handleChange}
          error={errors.minOrder}
          inputMode="decimal"
          autoComplete="off"
          hint="Subtotal needed before the coupon works; 0 means no minimum"
          required
        />
        <Field
          label="Last day"
          name="expiresOn"
          type="date"
          value={values.expiresOn}
          onChange={handleChange}
          error={errors.expiresOn}
          min={isEditing ? undefined : today}
          hint="The coupon works until the end of this day"
          required
        />
        <label className="coupon-form__check coupon-form__wide">
          <input type="checkbox" name="isActive" checked={values.isActive} onChange={handleChange} />
          Active: customers can use it
        </label>
      </form>
    </Modal>
  );
}
