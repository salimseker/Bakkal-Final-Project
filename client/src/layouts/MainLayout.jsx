// Frame of every shop page: skip link, navigation bar, the page itself and the
// footer. Pages are lazy-loaded, so the Suspense fallback lives here.

import { Suspense } from "react";
import { Outlet } from "react-router";
import Footer from "../components/shop/Footer.jsx";
import NavBar from "../components/shop/NavBar.jsx";
import { Spinner } from "../components/ui/index.js";
import "./MainLayout.css";

export default function MainLayout() {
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
