// Create / edit form for a product. Checks the values in the browser first
// (same limits as the server), then calls `onSubmit(body)`; when the server
// refuses, its field errors appear under the fields.
//   <ProductForm initialValues={values} categories={categories} submitLabel="Create product"
//                onSubmit={(body) => createAdminProduct(body)} onSaved={(product) => ...} cancelTo="/admin/products" />

import { useRef, useState } from "react";
import { Link } from "react-router";
import { fieldErrorsOf } from "../../api/http.js";
import { Button, ErrorMessage, buttonClassName } from "../ui/index.js";
import { BarcodeImageFields, BasicFields, PriceStockFields } from "./ProductFormFields.jsx";
import { PRODUCT_FIELD_ORDER, formValuesToPayload, validateProductForm } from "./productFormValues.js";
import "./ProductForm.css";

const CHECK_FIELDS_MESSAGE = "Please check the marked fields.";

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

  function handleChange(event) {
    const { name, type, value, checked } = event.target;
    setValues((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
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
      <BasicFields values={values} errors={errors} onChange={handleChange} categories={categories} />
      <PriceStockFields values={values} errors={errors} onChange={handleChange} />
      <BarcodeImageFields values={values} errors={errors} onChange={handleChange} />
      <div className="product-form__actions">
        <Link to={cancelTo} className={buttonClassName({ variant: "secondary" })}>
          Cancel
        </Link>
        <Button type="submit" isLoading={isSaving}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
