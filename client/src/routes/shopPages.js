// Lazy-loaded shop pages, kept apart from shopRoutes.jsx so that fast refresh
// keeps working. Each page is downloaded the first time it is opened.

import { lazy } from "react";

export const LoginPage = lazy(() => import("../pages/shop/LoginPage.jsx"));
export const RegisterPage = lazy(() => import("../pages/shop/RegisterPage.jsx"));
export const NotFoundPage = lazy(() => import("../pages/shop/NotFoundPage.jsx"));
export const ComingSoonPage = lazy(() => import("../pages/shop/ComingSoonPage.jsx"));
export const ProductListPage = lazy(() => import("../pages/shop/ProductListPage.jsx"));
