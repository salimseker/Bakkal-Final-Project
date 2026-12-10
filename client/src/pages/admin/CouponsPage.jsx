// Admin coupons: list (newest first), create and edit in a dialog, switch a
// coupon off or on again. Coupons are never deleted, so old orders keep theirs.

import { useState } from "react";
import { listCoupons, setCouponActive } from "../../api/admin/coupons.js";
import DataTable from "../../components/admin/DataTable.jsx";
import Toolbar from "../../components/admin/Toolbar.jsx";
import { Button, ErrorMessage } from "../../components/ui/index.js";
import { useApi } from "../../hooks/useApi.js";
import { useToast } from "../../hooks/useToast.js";
import CouponFormModal from "./coupons/CouponFormModal.jsx";
import { buildCouponColumns } from "./coupons/couponColumns.jsx";
import "./CouponsPage.css";

const CLOSED_FORM = Object.freeze({ isOpen: false, coupon: null });

export default function CouponsPage() {
  const toast = useToast();
  const { data: coupons, error, isLoading, reload } = useApi((signal) => listCoupons({ signal }), []);
  const [form, setForm] = useState(CLOSED_FORM);
  const [pendingIds, setPendingIds] = useState(() => new Set());

  function handleSaved(saved) {
    toast.success(form.coupon ? `${saved.code} was saved.` : `${saved.code} was created.`);
    setForm(CLOSED_FORM);
    reload();
  }

  async function handleToggleActive(coupon) {
    const isActive = !coupon.isActive;
    setPendingIds((current) => new Set(current).add(coupon.id));
    try {
      await setCouponActive(coupon, isActive);
      toast.success(isActive ? `${coupon.code} is active again.` : `${coupon.code} was deactivated.`);
      reload();
    } catch (toggleError) {
      toast.error(toggleError.message);
    } finally {
      setPendingIds((current) => new Set([...current].filter((id) => id !== coupon.id)));
    }
  }

  const columns = buildCouponColumns({
    pendingIds,
    onEdit: (coupon) => setForm({ isOpen: true, coupon }),
    onToggleActive: handleToggleActive,
  });

  return (
    <div className="coupons-page stack">
      <h1>Coupons</h1>

      <Toolbar actions={<Button onClick={() => setForm({ isOpen: true, coupon: null })}>New coupon</Button>}>
        <p className="coupons-page__intro">
          Customers enter a coupon code at checkout. Deactivate a coupon to stop it; old orders keep their discount.
        </p>
      </Toolbar>

      {error ? (
        <ErrorMessage title="Could not load coupons" message={error.message} onRetry={reload} />
      ) : (
        <DataTable
          caption="Coupons"
          columns={columns}
          rows={coupons ?? []}
          // Keep the rows on screen while the list refreshes after a change.
          isLoading={isLoading && coupons === null}
          emptyMessage="No coupons yet. Add the first one with “New coupon”."
        />
      )}

      {form.isOpen && (
        <CouponFormModal coupon={form.coupon} onClose={() => setForm(CLOSED_FORM)} onSaved={handleSaved} />
      )}
    </div>
  );
}
