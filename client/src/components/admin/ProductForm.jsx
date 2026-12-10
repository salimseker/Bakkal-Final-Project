// Create / edit form for a product. Checks the values in the browser first
// (same limits as the server), then calls `onSubmit(body)`; when the server
// refuses, its field errors appear under the fields.
//   <ProductForm initialValues={values} categories={categories} submitLabel="Create product"
//                onSubmit={(body) => createAdminProduct(body)} onSaved={(product) => ...} cancelTo="/admin/products" />

import { useRef, useState } from "react";
import { Link } from "react-router";
import { fieldErrorsOf } from "../../api/http.js";
import { Button, ConfirmDialog, ErrorMessage, buttonClassName } from "../ui/index.js";
import { BarcodeFields, BasicFields, ImageVisibilityFields, PriceStockFields } from "./ProductFormFields.jsx";
import { barcodeInfoToValues, conflictingFields, onlyEmptyFields } from "./barcodeFill.js";
import { PRODUCT_FIELD_ORDER, formValuesToPayload, validateProductForm } from "./productFormValues.js";
import "./ProductForm.css";

const CHECK_FIELDS_MESSAGE = "Please check the marked fields.";
const FIELD_LABELS = Object.freeze({ barcode: "barcode", name: "name", brand: "brand", imageUrl: "image URL" });

function serverErrorsOf(error) {
  if (error.code === "BARCODE_TAKEN") return { fields: { barcode: error.message }, message: CHECK_FIELDS_MESSAGE };
  const fields = fieldErrorsOf(error);
  return { fields, message: Object.keys(fields).length > 0 ? CHECK_FIELDS_MESSAGE : error.message };
}

function focusFirstError(form, errors) {
  const firstField = PRODUCT_FIELD_ORDER.find((field) => errors[field]);
  form?.elements.namedItem(firstField)?.focus();
}

export default function ProductForm({ initialValues, categories, submitLabel, onSubmit, onSaved, cancelTo }) {
  const formRef = useRef(null);
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  // Lookup result waiting for "replace what you typed?" ({ fills, conflicts }).
  const [pendingFill, setPendingFill] = useState(null);

  function handleChange(event) {
    const { name, type, value, checked } = event.target;
    setValues((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  }

  function applyFills(fills) {
    setValues((current) => ({ ...current, ...fills }));
    setErrors((current) => ({
      ...current,
      ...Object.fromEntries(Object.keys(fills).map((field) => [field, undefined])),
    }));
  }

  // Empty fields are filled at once; typed values are only replaced after asking.
  function handleBarcodeFound(info) {
    const fills = barcodeInfoToValues(info);
    const conflicts = conflictingFields(values, fills);
    if (conflicts.length === 0) {
      applyFills(fills);
      return;
    }
    setPendingFill({ fills, conflicts });
  }

  function resolvePendingFill(shouldReplace) {
    applyFills(shouldReplace ? pendingFill.fills : onlyEmptyFields(values, pendingFill.fills));
    setPendingFill(null);
  }

  function showErrors(fields, message) {
    setErrors(fields);
    setFormError(message);
    focusFirstError(formRef.current, fields);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSaving) return;

    const clientErrors = validateProductForm(values);
    if (Object.keys(clientErrors).length > 0) {
      showErrors(clientErrors, CHECK_FIELDS_MESSAGE);
      return;
    }

    setFormError(null);
    setIsSaving(true);
    try {
      const saved = await onSubmit(formValuesToPayload(values));
      onSaved(saved);
    } catch (error) {
      const { fields, message } = serverErrorsOf(error);
      showErrors(fields, message);
      setIsSaving(false);
    }
  }

  return (
    <form ref={formRef} className="product-form" onSubmit={handleSubmit} noValidate>
      {formError && <ErrorMessage title="Could not save the product" message={formError} />}
      <BarcodeFields values={values} errors={errors} onChange={handleChange} onBarcodeFound={handleBarcodeFound} />
      <BasicFields values={values} errors={errors} onChange={handleChange} categories={categories} />
      <PriceStockFields values={values} errors={errors} onChange={handleChange} />
      <ImageVisibilityFields values={values} errors={errors} onChange={handleChange} />
      <div className="product-form__actions">
        <Link to={cancelTo} className={buttonClassName({ variant: "secondary" })}>
          Cancel
        </Link>
        <Button type="submit" isLoading={isSaving}>
          {submitLabel}
        </Button>
      </div>
      <ConfirmDialog
        isOpen={pendingFill !== null}
        title="Replace what you typed?"
        message={`The barcode lookup has a different ${pendingFill?.conflicts.map((field) => FIELD_LABELS[field]).join(", ")}. Empty fields are filled either way.`}
        confirmLabel="Replace"
        cancelLabel="Keep mine"
        tone="primary"
        onConfirm={() => resolvePendingFill(true)}
        onCancel={() => resolvePendingFill(false)}
      />
    </form>
  );
}
