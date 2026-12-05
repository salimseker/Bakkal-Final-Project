// /login: email + password. After a successful login GuestRoute sends the user
// on to the `next` page from the URL (or home / the admin panel).

import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { fieldErrorsOf } from "../../api/http.js";
import { Button, Card, ErrorMessage, Field } from "../../components/ui/index.js";
import { useAuth } from "../../hooks/useAuth.js";
import { useToast } from "../../hooks/useToast.js";
import { validateLogin } from "../../utils/authValidation.js";
import "./AuthPage.css";

const EMPTY_FORM = Object.freeze({ email: "", password: "" });

export default function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const next = searchParams.get("next");
  const registerLink = next ? `/register?next=${encodeURIComponent(next)}` : "/register";

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;

    const errors = validateLogin(form);
    setFieldErrors(errors);
    setFormError(null);
    if (Object.keys(errors).length > 0) return;

    setIsSubmitting(true);
    try {
      const user = await login({ email: form.email.trim(), password: form.password });
      toast.success(`Welcome back, ${user.name}!`);
    } catch (error) {
      setFieldErrors(fieldErrorsOf(error));
      setFormError(error.message);
      setIsSubmitting(false);
    }
  }

  return (
    <div className="container auth-page">
      <Card as="section" padding="lg" className="auth-page__card" aria-labelledby="login-title">
        <header className="auth-page__header">
          <h1 id="login-title">Log in</h1>
          <p className="auth-page__intro">Log in to check out, track your orders and save favorites.</p>
        </header>

        {formError && <ErrorMessage title="Could not log you in" message={formError} />}

        <form className="auth-page__form" onSubmit={handleSubmit} noValidate>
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
            label="Password"
            type="password"
            name="password"
            autoComplete="current-password"
            value={form.password}
            onChange={handleChange}
            error={fieldErrors.password}
            required
          />
          <Button type="submit" isFullWidth isLoading={isSubmitting}>
            Log in
          </Button>
        </form>

        <p className="auth-page__switch">
          New to Bakkal? <Link to={registerLink}>Create an account</Link>
        </p>
      </Card>
    </div>
  );
}
