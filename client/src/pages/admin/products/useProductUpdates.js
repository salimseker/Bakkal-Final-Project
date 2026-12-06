// Quick changes on the product list (stock and visibility) without reloading
// it. Saved products replace their row until the list loads again, so the
// table never flashes and the admin keeps their place.
//   const { rows, pendingIds, saveStock, toggleVisibility } = useProductUpdates(products);

import { useState } from "react";
import { fieldErrorsOf } from "../../../api/http.js";
import { updateAdminProduct } from "../../../api/admin/products.js";
import { useToast } from "../../../hooks/useToast.js";

const UPDATE_ERROR_MESSAGE = "Could not save the product. Please try again.";

function errorMessageOf(error) {
  const fieldErrors = fieldErrorsOf(error);
  return fieldErrors.stock || fieldErrors.isActive || error?.message || UPDATE_ERROR_MESSAGE;
}

function visibilityMessage(product) {
  return product.isActive ? `${product.name} is visible in the shop again.` : `${product.name} is now hidden from the shop.`;
}

export function useProductUpdates(products) {
  const toast = useToast();
  const [savedById, setSavedById] = useState({});
  const [pendingIds, setPendingIds] = useState([]);
  const [sourceProducts, setSourceProducts] = useState(products);

  // A fresh list from the server is newer than anything saved here.
  if (products !== sourceProducts) {
    setSourceProducts(products);
    setSavedById({});
  }

  async function applyUpdate(product, changes, successMessage) {
    setPendingIds((ids) => [...ids, product.id]);
    try {
      const saved = await updateAdminProduct(product.id, changes);
      setSavedById((current) => ({ ...current, [saved.id]: saved }));
      toast.success(successMessage(saved));
      return true;
    } catch (error) {
      toast.error(errorMessageOf(error));
      return false;
    } finally {
      setPendingIds((ids) => ids.filter((id) => id !== product.id));
    }
  }

  return {
    rows: (products ?? []).map((product) => savedById[product.id] ?? product),
    pendingIds,
    saveStock: (product, stock) => applyUpdate(product, { stock }, (saved) => `Stock of ${saved.name} is now ${saved.stock}.`),
    toggleVisibility: (product) => applyUpdate(product, { isActive: !product.isActive }, visibilityMessage),
  };
}
