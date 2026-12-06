// Top bar of every shop page: logo, search box, Favorites, Orders, cart with a
// count badge and the account menu (or Log in / Register). Below 900 px the
// links fold into a menu opened by the "Menu" button.

import { useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { useAuth } from "../../hooks/useAuth.js";
import AccountMenu from "./AccountMenu.jsx";
import NavSearch from "./NavSearch.jsx";
import "./NavBar.css";

// TODO(day 6): read the number of products from store/cartStore.js.
const CART_COUNT = 0;

function navLinkClass({ isActive }) {
  return isActive ? "navbar__link navbar__link--active" : "navbar__link";
}

function CartLink({ count }) {
  const label = count === 1 ? "1 product" : `${count} products`;
  return (
    <NavLink to="/cart" className={navLinkClass}>
      Cart
      {count > 0 && (
        <span className="navbar__cart-badge">
          <span aria-hidden="true">{count}</span>
          <span className="visually-hidden">, {label}</span>
        </span>
      )}
    </NavLink>
  );
}

function GuestLinks() {
  const location = useLocation();
  // Keep the page the guest is on, so login brings them back to it
  // (not needed for home and the auth pages themselves).
  const hasNoNext = ["/", "/login", "/register"].includes(location.pathname);
  const next = hasNoNext ? "" : `?next=${encodeURIComponent(location.pathname + location.search)}`;

  return (
    <>
      <NavLink to={`/login${next}`} className={navLinkClass}>
        Log in
      </NavLink>
      <NavLink to={`/register${next}`} className="navbar__link navbar__link--button">
        Register
      </NavLink>
    </>
  );
}

export default function NavBar() {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  // The phone menu remembers the page it was opened on, so it closes by itself
  // after every navigation.
  const [openedOnKey, setOpenedOnKey] = useState(null);
  const isMenuOpen = openedOnKey === location.key;

  function toggleMenu() {
    setOpenedOnKey(isMenuOpen ? null : location.key);
  }

  return (
    <header className="navbar">
      <div className="container navbar__inner">
        <Link to="/" className="navbar__logo">
          <span aria-hidden="true">🛒</span> Bakkal
        </Link>

        <button
          type="button"
          className="navbar__menu-toggle"
          aria-expanded={isMenuOpen}
          aria-controls="navbar-menu"
          onClick={toggleMenu}
        >
          {isMenuOpen ? "Close" : "Menu"}
        </button>

        <div className="navbar__search">
          <NavSearch />
        </div>

        <nav
          id="navbar-menu"
          className={isMenuOpen ? "navbar__menu navbar__menu--open" : "navbar__menu"}
          aria-label="Main"
        >
          <NavLink to="/products" className={navLinkClass}>
            Products
          </NavLink>
          <NavLink to="/favorites" className={navLinkClass}>
            Favorites
          </NavLink>
          <NavLink to="/orders" className={navLinkClass}>
            Orders
          </NavLink>
          <CartLink count={CART_COUNT} />
          {!isLoading && (user ? <AccountMenu user={user} /> : <GuestLinks />)}
        </nav>
      </div>
    </header>
  );
}
