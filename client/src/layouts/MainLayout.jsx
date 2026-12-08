// Frame of every shop page: skip link, navigation bar, the page itself and the
// footer. Pages are lazy-loaded, so the Suspense fallback lives here.

import { Suspense, useEffect } from "react";
import { Outlet, useLocation, useNavigationType } from "react-router";
import Footer from "../components/shop/Footer.jsx";
import NavBar from "../components/shop/NavBar.jsx";
import { Spinner } from "../components/ui/index.js";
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

export default function MainLayout() {
  useScrollToTopOnNewPage();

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
