// Navigation of the admin panel: the sections, the signed-in admin, "Back to
// shop" and "Log out". From 900 px it is a fixed sidebar; below that it is a
// top bar whose links fold into a menu opened by the "Menu" button; Escape
// closes that menu and puts the focus back on the button.
// Orders shows how many orders are waiting (received + preparing).

import { useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router";
import { useAuth } from "../../hooks/useAuth.js";
import { useToast } from "../../hooks/useToast.js";
import { Button, classNames } from "../ui/index.js";
import { ADMIN_NAV_ITEMS } from "./adminNavItems.js";
import { useWaitingOrders } from "./useWaitingOrders.js";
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

// "Orders 3" on screen; the link's spoken name says "Orders, 3 waiting".
function WaitingBadge({ count }) {
  if (!count) return null;
  return (
    <span className="admin-sidebar__badge" aria-hidden="true">
      {count}
    </span>
  );
}

function navLabel(item, waitingOrders) {
  return item.hasWaitingBadge && waitingOrders ? `${item.label}, ${waitingOrders} waiting` : undefined;
}

export default function AdminSidebar() {
  const { user } = useAuth();
  const location = useLocation();
  const handleLogout = useLogout();
  const waitingOrders = useWaitingOrders();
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
    <header className="admin-sidebar" onKeyDown={handleKeyDown}>
      <div className="admin-sidebar__top">
        <Link to="/admin" className="admin-sidebar__brand">
          <span aria-hidden="true">🛒</span> Bakkal <span className="admin-sidebar__brand-tag">Admin</span>
        </Link>
        <button
          ref={toggleRef}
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
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={navLinkClass}
                  aria-label={navLabel(item, waitingOrders)}
                >
                  {item.label}
                  {item.hasWaitingBadge && <WaitingBadge count={waitingOrders} />}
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
