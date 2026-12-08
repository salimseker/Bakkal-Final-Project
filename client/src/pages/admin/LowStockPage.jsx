// /admin/low-stock: the product list limited to products that need restocking.
// A component of its own (not a second <ProductsPage> route), so switching
// between the two pages starts with a fresh list and search box.

import ProductsPage from "./ProductsPage.jsx";

export default function LowStockPage() {
  return <ProductsPage isLowStockView />;
}
