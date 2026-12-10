// Coupon box inside the cart summary. Guests are asked to log in first.
// A customer types a code and presses Apply; the server's reason (unknown,
// inactive, expired, minimum order) is shown under the field. An applied
// coupon shows its code with a Remove button.
//   <CouponInput isGuest={!user} appliedCode={code} isChecking={...}
//                error={...} notice={...} onApply={apply} onRemove={remove} />

import { useState } from "react";
import { Link } from "react-router";
import { COUPON_CODE_MAX_LENGTH } from "../../utils/constants.js";
import { Button, Field } from "../ui/index.js";
import "./CouponInput.css";

const LOGIN_FOR_COUPON_PATH = `/login?next=${encodeURIComponent("/cart")}`;

function AppliedCoupon({ code, isChecking, error, onRemove }) {
  return (
    <div className="coupon-input__applied">
      <p className="coupon-input__applied-text">
        <span aria-hidden="true">✓ </span>
        Coupon <strong>{code}</strong> {isChecking ? "is being checked…" : "is applied."}
      </p>
      {error && (
        <p className="coupon-input__error" role="alert">
          {error.message}
        </p>
      )}
      <Button variant="ghost" size="sm" onClick={onRemove}>
        Remove{" "}
        <span className="visually-hidden">coupon {code}</span>
      </Button>
    </div>
  );
}

export default function CouponInput({ isGuest, appliedCode, isChecking, error, notice, onApply, onRemove }) {
  const [code, setCode] = useState("");
  const [message, setMessage] = useState(null);
  const [isApplying, setIsApplying] = useState(false);

  if (isGuest) {
    return (
      <p className="coupon-input__guest">
        Have a coupon? <Link to={LOGIN_FOR_COUPON_PATH}>Log in to use it</Link>.
      </p>
    );
  }

  if (appliedCode) {
    return <AppliedCoupon code={appliedCode} isChecking={isChecking} error={error} onRemove={onRemove} />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isApplying) return;
    if (!code.trim()) {
      setMessage("Enter a coupon code.");
      return;
    }
    setIsApplying(true);
    const failure = await onApply(code);
    setIsApplying(false);
    setMessage(failure);
    if (!failure) setCode("");
  }

  return (
    <form className="coupon-input" onSubmit={handleSubmit} noValidate>
      {notice && (
        <p className="coupon-input__notice" role="status">
          {notice}
        </p>
      )}
      <div className="coupon-input__row">
        <Field
          label="Coupon code"
          name="couponCode"
          autoComplete="off"
          autoCapitalize="characters"
          maxLength={COUPON_CODE_MAX_LENGTH}
          className="coupon-input__field"
          value={code}
          onChange={(event) => {
            setCode(event.target.value);
            setMessage(null);
          }}
          error={message}
        />
        <Button type="submit" variant="secondary" isLoading={isApplying} className="coupon-input__apply">
          Apply
        </Button>
      </div>
    </form>
  );
}
