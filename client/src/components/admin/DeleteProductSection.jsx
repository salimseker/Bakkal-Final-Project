// "Delete product" box under the edit form. Deleting is only possible for a
// product that was never ordered; for the others the server answers
// PRODUCT_HAS_ORDERS and the box offers to hide the product instead, which
// keeps it in old orders but removes it from the shop.
//   <DeleteProductSection product={product} onDeleted={goBack} onHidden={goBack} />

import { useState } from "react";
import { deleteAdminProduct, updateAdminProduct } from "../../api/admin/products.js";
import { useToast } from "../../hooks/useToast.js";
import { Button, ConfirmDialog } from "../ui/index.js";

const HAS_ORDERS_CODE = "PRODUCT_HAS_ORDERS";

export default function DeleteProductSection({ product, onDeleted, onHidden }) {
  const toast = useToast();
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [hasOrders, setHasOrders] = useState(false);

  async function handleDelete() {
    setIsBusy(true);
    try {
      await deleteAdminProduct(product.id);
      toast.success(`${product.name} was deleted.`);
      onDeleted();
    } catch (error) {
      setIsConfirmOpen(false);
      setIsBusy(false);
      if (error.code === HAS_ORDERS_CODE) {
        setHasOrders(true);
        return;
      }
      toast.error(error.message);
    }
  }

  async function handleHide() {
    setIsBusy(true);
    try {
      await updateAdminProduct(product.id, { isActive: false });
      toast.success(`${product.name} is now hidden from the shop.`);
      onHidden();
    } catch (error) {
      setIsBusy(false);
      toast.error(error.message);
    }
  }

  return (
    <section className="delete-product" aria-labelledby="delete-product-title">
      <h2 id="delete-product-title" className="delete-product__title">
        Delete product
      </h2>
      {hasOrders ? (
        <div className="delete-product__notice" role="alert">
          <p>
            {product.name} appears in orders, so it cannot be deleted.{" "}
            {product.isActive
              ? "Hide it instead: it stays in old orders but leaves the shop."
              : "It is already hidden from the shop."}
          </p>
          {product.isActive && (
            <Button variant="secondary" onClick={handleHide} isLoading={isBusy}>
              Hide product
            </Button>
          )}
        </div>
      ) : (
        <>
          <p className="delete-product__text">
            Only products that were never ordered can be deleted. To stop selling an ordered product, hide it.
          </p>
          <Button variant="danger" onClick={() => setIsConfirmOpen(true)}>
            Delete product
          </Button>
        </>
      )}
      <ConfirmDialog
        isOpen={isConfirmOpen}
        title={`Delete ${product.name}?`}
        message="The product is removed for good. This cannot be undone."
        confirmLabel="Delete product"
        cancelLabel="Keep product"
        isConfirming={isBusy}
        onConfirm={handleDelete}
        onCancel={() => setIsConfirmOpen(false)}
      />
    </section>
  );
}
