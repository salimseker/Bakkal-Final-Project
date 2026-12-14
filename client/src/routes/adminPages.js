// Lazy-loaded admin pages, kept apart from adminRoutes.jsx so that fast refresh
// keeps working. Each page is downloaded the first time it is opened, so
// customers never download the admin pages.

import { lazy } from "react";

export const AdminPlaceholderPage = lazy(() => import("../pages/admin/AdminPlaceholderPage.jsx"));
export const AdminNotFoundPage = lazy(() => import("../pages/admin/AdminNotFoundPage.jsx"));
export const ProductsPage = lazy(() => import("../pages/admin/ProductsPage.jsx"));
export const LowStockPage = lazy(() => import("../pages/admin/LowStockPage.jsx"));
export const CategoriesPage = lazy(() => import("../pages/admin/CategoriesPage.jsx"));
export const ProductFormPage = lazy(() => import("../pages/admin/ProductFormPage.jsx"));
export const CouponsPage = lazy(() => import("../pages/admin/CouponsPage.jsx"));
export const OrdersPage = lazy(() => import("../pages/admin/OrdersPage.jsx"));
export const OrderDetailPage = lazy(() => import("../pages/admin/OrderDetailPage.jsx"));
