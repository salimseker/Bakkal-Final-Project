// Cells of the admin coupon table, used by couponColumns.jsx. Status is always
// written out in words; the badge color only repeats it.

import { Badge, Button } from "../../../components/ui/index.js";
import { formatMoney } from "../../../utils/money.js";
import { isCouponExpired } from "./couponFormValues.js";

const dateFormatter = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });

export function CouponCodeCell({ coupon }) {
  return <span className="coupon-code">{coupon.code}</span>;
}

export function CouponValueCell({ coupon }) {
  return coupon.type === "percent" ? `${coupon.value}%` : formatMoney(coupon.value);
}

export function MinOrderCell({ coupon }) {
  return coupon.minOrder === 0 ? <span className="coupon-muted">None</span> : formatMoney(coupon.minOrder);
}

export function ExpiryCell({ coupon }) {
  return (
    <span className="coupon-expiry">
      <time dateTime={coupon.expiresAt}>{dateFormatter.format(new Date(coupon.expiresAt))}</time>
      {isCouponExpired(coupon) && <Badge tone="warning">Expired</Badge>}
    </span>
  );
}

export function ActiveCell({ coupon }) {
  return coupon.isActive ? <Badge tone="success">Active</Badge> : <Badge tone="neutral">Inactive</Badge>;
}

export function CouponActions({ coupon, isPending, onEdit, onToggleActive }) {
  const toggleLabel = coupon.isActive ? "Deactivate" : "Activate";
  return (
    <div className="coupon-actions">
      <Button variant="secondary" size="sm" onClick={() => onEdit(coupon)} aria-label={`Edit ${coupon.code}`}>
        Edit
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => onToggleActive(coupon)}
        isLoading={isPending}
        aria-label={`${toggleLabel} ${coupon.code}`}
      >
        {toggleLabel}
      </Button>
    </div>
  );
}
