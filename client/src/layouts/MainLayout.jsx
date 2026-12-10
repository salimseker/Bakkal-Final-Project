// Frame of every shop page: skip link, navigation bar, the page itself and the
// footer. Pages are lazy-loaded, so the Suspense fallback lives here. It also
// loads the customer's favorites after login, so every heart shows the truth.

import { Suspense, useEffect } from "react";
import { Outlet, useLocation, useNavigationType } from "react-router";
import Footer from "../components/shop/Footer.jsx";
import NavBar from "../components/shop/NavBar.jsx";
import { Spinner } from "../components/ui/index.js";
import { useAuth } from "../hooks/useAuth.js";
import { useFavoritesStore } from "../store/favoritesStore.js";
import { ROLES } from "../utils/constants.js";
import "./MainLayout.css";

// A link to another page starts at the top (for example a related product at
// the bottom of a product page). Back and Forward ("POP") are left alone, and
// filter changes on the same page do not jump.
function useScrollToTopOnNewPage() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    if (navigationType !== "POP") document.documentElement.scrollTop = 0;
  }, [pathname, navigationType]);
}

// Favorites are loaded once per customer login and forgotten on logout.
function useFavoritesOfCustomer() {
  const { user } = useAuth();
  const customerId = user?.role === ROLES.CUSTOMER ? user.id : null;

  useEffect(() => {
    const favorites = useFavoritesStore.getState();
    if (customerId) favorites.load();
    else favorites.reset();
  }, [customerId]);
}

export default function MainLayout() {
  useScrollToTopOnNewPage();
  useFavoritesOfCustomer();

  return (
    <div className="main-layout">
      <a className="main-layout__skip-link" href="#main-content">
        Skip to main content
      </a>
      <NavBar />
      <main id="main-content" className="main-layout__content" tabIndex={-1}>
        <Suspense
          fallback={
            <div className="container main-layout__loading">
              <Spinner size="lg" label="Loading page…" />
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
