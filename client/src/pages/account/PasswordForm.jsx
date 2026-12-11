// "Change password" card of the account page (PUT /api/auth/me/password).
// The current password is required; a wrong one comes back from the server as
// a VALIDATION_ERROR on currentPassword and is shown under that field.

import { useState } from "react";
import { changePassword } from "../../api/auth.js";
import { fieldErrorsOf } from "../../api/http.js";
import { Button, Card, ErrorMessage, Field } from "../../components/ui/index.js";
import { useToast } from "../../hooks/useToast.js";
import { validatePasswordChange } from "../../utils/authValidation.js";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "../../utils/constants.js";

const EMPTY_FORM = Object.freeze({ currentPassword: "", newPassword: "", confirmPassword: "" });

export default function PasswordForm() {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSaving) return;

    const errors = validatePasswordChange(form);
    setFieldErrors(errors);
    setFormError(null);
    if (Object.keys(errors).length > 0) return;

    setIsSaving(true);
    try {
      await changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      setForm(EMPTY_FORM);
      toast.success("Your password was changed.");
    } catch (error) {
      const serverErrors = fieldErrorsOf(error);
      setFieldErrors(serverErrors);
      // A field error is enough; other failures get the box.
      setFormError(Object.keys(serverErrors).length > 0 ? null : error.message);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Card as="section" padding="lg" className="account-page__card" aria-labelledby="password-title">
      <h2 id="password-title" className="account-page__card-title">
        Change password
      </h2>
      {formError && <ErrorMessage title="Could not change your password" message={formError} />}
      <form className="account-page__form" onSubmit={handleSubmit} noValidate>
        <Field
          label="Current password"
          type="password"
          name="currentPassword"
          autoComplete="current-password"
          maxLength={PASSWORD_MAX_LENGTH}
          value={form.currentPassword}
          onChange={handleChange}
          error={fieldErrors.currentPassword}
          required
        />
        <Field
          label="New password"
          type="password"
          name="newPassword"
          autoComplete="new-password"
          hint={`${PASSWORD_MIN_LENGTH}–${PASSWORD_MAX_LENGTH} characters, with at least one letter and one digit`}
          maxLength={PASSWORD_MAX_LENGTH}
          value={form.newPassword}
          onChange={handleChange}
          error={fieldErrors.newPassword}
          required
        />
        <Field
          label="Repeat new password"
          type="password"
          name="confirmPassword"
          autoComplete="new-password"
          maxLength={PASSWORD_MAX_LENGTH}
          value={form.confirmPassword}
          onChange={handleChange}
          error={fieldErrors.confirmPassword}
          required
        />
        <Button type="submit" isLoading={isSaving}>
          Change password
        </Button>
      </form>
    </Card>
  );
}
