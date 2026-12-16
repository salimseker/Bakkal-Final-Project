// Top bar of every shop page: logo, search box, Favorites, Orders, cart with a
// count badge and the account menu (or Log in / Register). Below 900 px the
// links fold into a menu opened by the "Menu" button; Escape closes it and puts
// focus back on that button.

import { useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { useAuth } from "../../hooks/useAuth.js";
import { selectCartCount, useCartStore } from "../../store/cartStore.js";
import AccountMenu from "./AccountMenu.jsx";
import SearchBar from "./SearchBar.jsx";
import "./NavBar.css";

function navLinkClass({ isActive }) {
  return isActive ? "navbar__link navbar__link--active" : "navbar__link";
}

function CartLink() {
  const count = useCartStore(selectCartCount);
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
  const toggleRef = useRef(null);

  function toggleMenu() {
    setOpenedOnKey(isMenuOpen ? null : location.key);
  }

  function handleKeyDown(event) {
    if (event.key !== "Escape" || !isMenuOpen) return;
    setOpenedOnKey(null);
    toggleRef.current?.focus();
  }

  return (
    <header className="navbar" onKeyDown={handleKeyDown}>
      <div className="container navbar__inner">
        <Link to="/" className="navbar__logo">
          <span aria-hidden="true">🛒</span> Bakkal
        </Link>

        <button
          ref={toggleRef}
          type="button"
          className="navbar__menu-toggle"
          aria-expanded={isMenuOpen}
          aria-controls="navbar-menu"
          onClick={toggleMenu}
        >
          {isMenuOpen ? "Close" : "Menu"}
        </button>

        <div className="navbar__search">
          <SearchBar />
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
          <CartLink />
          {!isLoading && (user ? <AccountMenu user={user} /> : <GuestLinks />)}
        </nav>
      </div>
    </header>
  );
}
