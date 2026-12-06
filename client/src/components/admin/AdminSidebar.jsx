// Navigation of the admin panel: the sections, the signed-in admin, "Back to
// shop" and "Log out". From 900 px it is a fixed sidebar; below that it is a
// top bar whose links fold into a menu opened by the "Menu" button.

import { useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router";
import { useAuth } from "../../hooks/useAuth.js";
import { useToast } from "../../hooks/useToast.js";
import { Button, classNames } from "../ui/index.js";
import { ADMIN_NAV_ITEMS } from "./adminNavItems.js";
import "./AdminSidebar.css";

const LOGOUT_ERROR_MESSAGE = "Could not log out. Please try again.";

function navLinkClass({ isActive }) {
  return classNames("admin-sidebar__link", isActive && "admin-sidebar__link--active");
}

// Leaves the panel first: once the user is cleared, AdminRoute would otherwise
// send the page to /login before this navigation runs.
function useLogout() {
  const { logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  return async function handleLogout() {
    navigate("/", { replace: true });
    try {
      await logout();
      toast.success("You have been logged out.");
    } catch (error) {
      toast.error(error?.message || LOGOUT_ERROR_MESSAGE);
    }
  };
}

export default function AdminSidebar() {
  const { user } = useAuth();
  const location = useLocation();
  const handleLogout = useLogout();
  // The phone menu remembers the page it was opened on, so it closes by itself
  // after every navigation.
  const [openedOnKey, setOpenedOnKey] = useState(null);
  const isMenuOpen = openedOnKey === location.key;

  function toggleMenu() {
    setOpenedOnKey(isMenuOpen ? null : location.key);
  }

  return (
    <header className="admin-sidebar">
      <div className="admin-sidebar__top">
        <Link to="/admin" className="admin-sidebar__brand">
          <span aria-hidden="true">🛒</span> Bakkal <span className="admin-sidebar__brand-tag">Admin</span>
        </Link>
        <button
          type="button"
          className="admin-sidebar__toggle"
          aria-expanded={isMenuOpen}
          aria-controls="admin-menu"
          onClick={toggleMenu}
        >
          {isMenuOpen ? "Close" : "Menu"}
        </button>
      </div>

      <div id="admin-menu" className={classNames("admin-sidebar__menu", isMenuOpen && "admin-sidebar__menu--open")}>
        <nav aria-label="Admin">
          <ul className="admin-sidebar__list">
            {ADMIN_NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={item.end} className={navLinkClass}>
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="admin-sidebar__footer">
          {user && (
            <p className="admin-sidebar__user">
              Signed in as <strong>{user.name}</strong>
            </p>
          )}
          <Link to="/" className="admin-sidebar__link">
            <span aria-hidden="true">←</span>
            Back to shop
          </Link>
          <Button variant="secondary" size="sm" onClick={handleLogout}>
            Log out
          </Button>
        </div>
      </div>
    </header>
  );
}
