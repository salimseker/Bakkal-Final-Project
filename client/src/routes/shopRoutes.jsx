// Shop and account routes. Every page is lazy-loaded inside MainLayout.
// Customer-only pages sit under ProtectedRoute (guests → /login?next=…);
// login and register sit under GuestRoute (logged-in users skip them).
// Pages built on later days still show ComingSoonPage.

import { Route } from "react-router";
import GuestRoute from "../components/shop/GuestRoute.jsx";
import ProtectedRoute from "../components/shop/ProtectedRoute.jsx";
import MainLayout from "../layouts/MainLayout.jsx";
import {
  AccountPage,
  CartPage,
  CheckoutPage,
  ComingSoonPage,
  FavoritesPage,
  HomePage,
  LoginPage,
  NotFoundPage,
  ProductDetailPage,
  ProductListPage,
  RegisterPage,
} from "./shopPages.js";

// TODO(days 10–11): replace each ComingSoonPage with the real page.
function comingSoon(title) {
  return <ComingSoonPage title={title} />;
}

const shopRoutes = (
  <Route element={<MainLayout />}>
    <Route path="/" element={<HomePage />} />
    <Route path="/products" element={<ProductListPage />} />
    <Route path="/products/:id" element={<ProductDetailPage />} />
    <Route path="/cart" element={<CartPage />} />

    <Route element={<GuestRoute />}>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
    </Route>

    <Route element={<ProtectedRoute />}>
      <Route path="/checkout" element={<CheckoutPage />} />
      <Route path="/orders" element={comingSoon("My orders")} />
      <Route path="/orders/:id" element={comingSoon("Order")} />
      <Route path="/favorites" element={<FavoritesPage />} />
      <Route path="/account" element={<AccountPage />} />
    </Route>

    <Route path="*" element={<NotFoundPage />} />
  </Route>
);

export default shopRoutes;
