// Lazy-loaded shop pages, kept apart from shopRoutes.jsx so that fast refresh
// keeps working. Each page is downloaded the first time it is opened.

import { lazy } from "react";

export const LoginPage = lazy(() => import("../pages/shop/LoginPage.jsx"));
export const RegisterPage = lazy(() => import("../pages/shop/RegisterPage.jsx"));
export const NotFoundPage = lazy(() => import("../pages/shop/NotFoundPage.jsx"));
export const ProductListPage = lazy(() => import("../pages/shop/ProductListPage.jsx"));
export const ProductDetailPage = lazy(() => import("../pages/shop/ProductDetailPage.jsx"));
export const CartPage = lazy(() => import("../pages/shop/CartPage.jsx"));
export const CheckoutPage = lazy(() => import("../pages/shop/CheckoutPage.jsx"));
export const FavoritesPage = lazy(() => import("../pages/account/FavoritesPage.jsx"));
export const AccountPage = lazy(() => import("../pages/account/AccountPage.jsx"));
export const OrdersPage = lazy(() => import("../pages/account/OrdersPage.jsx"));
export const OrderDetailPage = lazy(() => import("../pages/account/OrderDetailPage.jsx"));

// The home page is the landing page and where Log out goes, so it is part of
// the main bundle. Lazy, it would keep a customer-only page on screen while
// it downloads after Log out, and that page would then redirect to /login.
export { default as HomePage } from "../pages/shop/HomePage.jsx";
