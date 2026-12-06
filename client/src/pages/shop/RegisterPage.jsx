// /register: name, email, phone and password. The new customer is logged in
// right away; GuestRoute then sends them on to the `next` page (or home).

import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { fieldErrorsOf } from "../../api/http.js";
import { Button, Card, ErrorMessage, Field } from "../../components/ui/index.js";
import { useAuth } from "../../hooks/useAuth.js";
import { useToast } from "../../hooks/useToast.js";
import { validateRegister } from "../../utils/authValidation.js";
import { NAME_MAX_LENGTH, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "../../utils/constants.js";
import "./AuthPage.css";

const EMPTY_FORM = Object.freeze({
  name: "",
  email: "",
  phone: "",
  password: "",
  confirmPassword: "",
});

const PHONE_LENGTH = 11;
const EMAIL_TAKEN = "EMAIL_TAKEN";

// Server answer → { fieldErrors, formError }. A taken email belongs under the email field.
function errorsFromServer(error) {
  if (error.code === EMAIL_TAKEN) {
    return { fieldErrors: { email: error.message }, formError: null };
  }
  return { fieldErrors: fieldErrorsOf(error), formError: error.message };
}

export default function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const next = searchParams.get("next");
  const loginLink = next ? `/login?next=${encodeURIComponent(next)}` : "/login";

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;

    const errors = validateRegister(form);
    setFieldErrors(errors);
    setFormError(null);
    if (Object.keys(errors).length > 0) return;

    setIsSubmitting(true);
    try {
      const user = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password,
      });
      toast.success(`Welcome to Bakkal, ${user.name}!`);
    } catch (error) {
      const serverErrors = errorsFromServer(error);
      setFieldErrors(serverErrors.fieldErrors);
      setFormError(serverErrors.formError);
      setIsSubmitting(false);
    }
  }

  return (
    <div className="container auth-page">
      <Card as="section" padding="lg" className="auth-page__card" aria-labelledby="register-title">
        <header className="auth-page__header">
          <h1 id="register-title">Create an account</h1>
          <p className="auth-page__intro">Order from your neighborhood market in a few clicks.</p>
        </header>

        {formError && <ErrorMessage title="Could not create your account" message={formError} />}

        <form className="auth-page__form" onSubmit={handleSubmit} noValidate>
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
            label="Email"
            type="email"
            name="email"
            autoComplete="email"
            value={form.email}
            onChange={handleChange}
            error={fieldErrors.email}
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
          <Field
            label="Password"
            type="password"
            name="password"
            autoComplete="new-password"
            hint={`${PASSWORD_MIN_LENGTH}–${PASSWORD_MAX_LENGTH} characters, with at least one letter and one digit`}
            maxLength={PASSWORD_MAX_LENGTH}
            value={form.password}
            onChange={handleChange}
            error={fieldErrors.password}
            required
          />
          <Field
            label="Repeat password"
            type="password"
            name="confirmPassword"
            autoComplete="new-password"
            maxLength={PASSWORD_MAX_LENGTH}
            value={form.confirmPassword}
            onChange={handleChange}
            error={fieldErrors.confirmPassword}
            required
          />
          <Button type="submit" isFullWidth isLoading={isSubmitting}>
            Create account
          </Button>
        </form>

        <p className="auth-page__switch">
          Already have an account? <Link to={loginLink}>Log in</Link>
        </p>
      </Card>
    </div>
  );
}
