// Form field: label + input / select / textarea + optional hint and error.
// The label is always linked to the control, and the hint and error are linked
// through aria-describedby. Every other prop goes to the control itself.
//   <Field label="E-mail" type="email" name="email" value={email}
//          onChange={(e) => setEmail(e.target.value)} error={errors.email} required />
//   <Field as="select" label="Category" value={categoryId} onChange={...}>
//     <option value="">All categories</option>
//   </Field>
//   <Field as="textarea" label="Delivery note" hint="Optional, max 200 characters" rows={3} />

import { useId } from "react";
import { classNames } from "./classNames.js";
import "./Field.css";

const CONTROL_TAGS = new Set(["input", "select", "textarea"]);

export default function Field({
  label,
  as = "input",
  id,
  hint,
  error,
  required = false,
  className,
  children,
  ...controlProps
}) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  const describedBy = classNames(hintId, errorId) || undefined;
  const Control = CONTROL_TAGS.has(as) ? as : "input";
  const hasChildren = Control !== "input";

  return (
    <div className={classNames("field", error && "field--invalid", className)}>
      <label className="field__label" htmlFor={controlId}>
        {label}
        {required && (
          <span className="field__required" aria-hidden="true">
            {" *"}
          </span>
        )}
      </label>

      <Control
        id={controlId}
        className={`field__control field__control--${Control}`}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...controlProps}
      >
        {hasChildren ? children : undefined}
      </Control>

      {hint && (
        <p id={hintId} className="field__hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="field__error">
          {error}
        </p>
      )}
    </div>
  );
}
