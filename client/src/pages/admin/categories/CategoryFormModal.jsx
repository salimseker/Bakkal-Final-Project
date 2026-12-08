// Dialog to create a category, or to edit one when `category` is given. Mount
// it only while it is open, so every opening starts with fresh values.
//   {isFormOpen && <CategoryFormModal category={category} onClose={close} onSaved={handleSaved} />}

import { useId, useState } from "react";
import { createCategory, updateCategory } from "../../../api/admin/categories.js";
import { fieldErrorsOf } from "../../../api/http.js";
import { Button, ErrorMessage, Field, Modal } from "../../../components/ui/index.js";
import { CATEGORY_NAME_MAX_LENGTH, validateCategory } from "./validateCategory.js";

const SAVE_ERROR_TITLE = "Could not save the category";

// Errors that belong to a field are shown under it; everything else on top.
function toFormErrors(error) {
  if (error.code === "CATEGORY_EXISTS") return { fields: { name: error.message }, form: null };
  const fields = fieldErrorsOf(error);
  const hasFieldErrors = Boolean(fields.name || fields.icon);
  return { fields, form: hasFieldErrors ? null : error.message };
}

export default function CategoryFormModal({ category = null, onClose, onSaved }) {
  const formId = useId();
  const [form, setForm] = useState({ name: category?.name ?? "", icon: category?.icon ?? "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const isEditing = category !== null;

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  }

  function handleClose() {
    if (!isSaving) onClose();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSaving) return;

    const errors = validateCategory(form);
    setFieldErrors(errors);
    setFormError(null);
    if (Object.keys(errors).length > 0) return;

    const values = { name: form.name.trim(), icon: form.icon.trim() || null };
    setIsSaving(true);
    try {
      const saved = isEditing ? await updateCategory(category.id, values) : await createCategory(values);
      onSaved(saved);
    } catch (error) {
      const { fields, form: message } = toFormErrors(error);
      setFieldErrors(fields);
      setFormError(message);
      setIsSaving(false);
    }
  }

  return (
    <Modal
      isOpen
      onClose={handleClose}
      title={isEditing ? "Edit category" : "New category"}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} isLoading={isSaving}>
            {isEditing ? "Save changes" : "Create category"}
          </Button>
        </>
      }
    >
      <form id={formId} className="stack" onSubmit={handleSubmit} noValidate>
        {formError && <ErrorMessage title={SAVE_ERROR_TITLE} message={formError} />}
        <Field
          label="Name"
          name="name"
          value={form.name}
          onChange={handleChange}
          error={fieldErrors.name}
          maxLength={CATEGORY_NAME_MAX_LENGTH}
          autoComplete="off"
          required
          data-autofocus
        />
        <Field
          label="Icon"
          name="icon"
          value={form.icon}
          onChange={handleChange}
          error={fieldErrors.icon}
          hint="Optional: one emoji shown next to the name, like 🥛"
          autoComplete="off"
        />
      </form>
    </Modal>
  );
}
