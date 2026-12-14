// Admin panel routes. Everything under /admin is guarded by AdminRoute and drawn
// inside AdminLayout (sidebar + page). Pages are lazy-loaded.
// Pages built on later days still show AdminPlaceholderPage.

import { Route } from "react-router";
import AdminRoute from "../components/admin/AdminRoute.jsx";
import AdminLayout from "../layouts/AdminLayout.jsx";
import {
  AdminNotFoundPage,
  AdminPlaceholderPage,
  CategoriesPage,
  CouponsPage,
  LowStockPage,
  OrderDetailPage,
  OrdersPage,
  ProductFormPage,
  ProductsPage,
} from "./adminPages.js";

// TODO(days 11–12): replace each placeholder with the real page.
function placeholder(title) {
  return <AdminPlaceholderPage title={title} />;
}

const adminRoutes = (
  <Route path="/admin" element={<AdminRoute />}>
    <Route element={<AdminLayout />}>
      <Route index element={placeholder("Dashboard")} />
      <Route path="products" element={<ProductsPage />} />
      <Route path="products/new" element={<ProductFormPage />} />
      <Route path="products/:id/edit" element={<ProductFormPage />} />
      <Route path="low-stock" element={<LowStockPage />} />
      <Route path="categories" element={<CategoriesPage />} />
      <Route path="orders" element={<OrdersPage />} />
      <Route path="orders/:id" element={<OrderDetailPage />} />
      <Route path="coupons" element={<CouponsPage />} />
      <Route path="*" element={<AdminNotFoundPage />} />
    </Route>
  </Route>
);

export default adminRoutes;
