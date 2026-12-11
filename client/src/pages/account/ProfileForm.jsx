// "Your details" card of the account page: name and phone (PATCH /api/auth/me).
// The email cannot be changed and is shown as text.

import { useState } from "react";
import { updateProfile } from "../../api/auth.js";
import { fieldErrorsOf } from "../../api/http.js";
import { Button, Card, ErrorMessage, Field } from "../../components/ui/index.js";
import { useAuth } from "../../hooks/useAuth.js";
import { useToast } from "../../hooks/useToast.js";
import { validateProfile } from "../../utils/authValidation.js";
import { NAME_MAX_LENGTH } from "../../utils/constants.js";

const PHONE_LENGTH = 11;

export default function ProfileForm() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: user.name, phone: user.phone ?? "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const isUnchanged = form.name.trim() === user.name && form.phone.trim() === (user.phone ?? "");

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSaving) return;

    const errors = validateProfile(form);
    setFieldErrors(errors);
    setFormError(null);
    if (Object.keys(errors).length > 0) return;

    setIsSaving(true);
    try {
      const updated = await updateProfile({ name: form.name.trim(), phone: form.phone.trim() });
      setUser(updated);
      setForm({ name: updated.name, phone: updated.phone ?? "" });
      toast.success("Your details were saved.");
    } catch (error) {
      setFieldErrors(fieldErrorsOf(error));
      setFormError(error.message);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Card as="section" padding="lg" className="account-page__card" aria-labelledby="profile-title">
      <h2 id="profile-title" className="account-page__card-title">
        Your details
      </h2>
      {formError && <ErrorMessage title="Could not save your details" message={formError} />}
      <form className="account-page__form" onSubmit={handleSubmit} noValidate>
        <p className="account-page__readonly">
          Email: <strong>{user.email}</strong> (cannot be changed)
        </p>
        <Field
          label="Full name"
          name="name"
          autoComplete="name"
          maxLength={NAME_MAX_LENGTH}
          value={form.name}
          onChange={handleChange}
          error={fieldErrors.name}
          required
        />
        <Field
          label="Mobile phone"
          type="tel"
          name="phone"
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="05XXXXXXXXX"
          hint="11 digits, starting with 05"
          maxLength={PHONE_LENGTH}
          value={form.phone}
          onChange={handleChange}
          error={fieldErrors.phone}
          required
        />
        <Button type="submit" isLoading={isSaving} disabled={isUnchanged}>
          Save details
        </Button>
      </form>
    </Card>
  );
}
