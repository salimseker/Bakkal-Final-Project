// Column config of the admin coupon table (see DataTable).
//   buildCouponColumns({ pendingIds, onEdit, onToggleActive })

import {
  ActiveCell,
  CouponActions,
  CouponCodeCell,
  CouponValueCell,
  ExpiryCell,
  MinOrderCell,
} from "./CouponCells.jsx";
import { COUPON_TYPE_LABELS } from "./couponFormValues.js";

export function buildCouponColumns({ pendingIds, onEdit, onToggleActive }) {
  return [
    { key: "code", header: "Code", render: (coupon) => <CouponCodeCell coupon={coupon} /> },
    { key: "type", header: "Type", render: (coupon) => COUPON_TYPE_LABELS[coupon.type] },
    { key: "value", header: "Value", align: "end", render: (coupon) => <CouponValueCell coupon={coupon} /> },
    { key: "minOrder", header: "Minimum order", align: "end", render: (coupon) => <MinOrderCell coupon={coupon} /> },
    { key: "expiresAt", header: "Last day", render: (coupon) => <ExpiryCell coupon={coupon} /> },
    { key: "isActive", header: "Status", render: (coupon) => <ActiveCell coupon={coupon} /> },
    {
      key: "actions",
      header: "Actions",
      align: "end",
      render: (coupon) => (
        <CouponActions
          coupon={coupon}
          isPending={pendingIds.has(coupon.id)}
          onEdit={onEdit}
          onToggleActive={onToggleActive}
        />
      ),
    },
  ];
}
