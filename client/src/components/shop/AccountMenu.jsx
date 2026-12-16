// Account button in the navigation bar. It opens a small menu with the account
// page and Log out. It closes on a click outside, when keyboard focus leaves
// it, and on Escape, which also puts focus back on the account button
// (WAI-ARIA disclosure pattern).

import { useEffect, useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useAuth } from "../../hooks/useAuth.js";
import { useToast } from "../../hooks/useToast.js";
import { ROLES } from "../../utils/constants.js";

function firstName(name) {
  return name.trim().split(/\s+/)[0];
}

export default function AccountMenu({ user }) {
  const { logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const containerRef = useRef(null);
  const toggleRef = useRef(null);
  const menuId = useId();

  useEffect(() => {
    if (!isOpen) return undefined;

    function handlePointerDown(event) {
      if (!containerRef.current?.contains(event.target)) setIsOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isOpen]);

  function handleKeyDown(event) {
    if (event.key !== "Escape" || !isOpen) return;
    // Only this menu closes: the phone menu around it stays open.
    event.stopPropagation();
    setIsOpen(false);
    toggleRef.current?.focus();
  }

  function handleBlur(event) {
    // relatedTarget is where focus goes next (null when it leaves the page).
    if (isOpen && !containerRef.current?.contains(event.relatedTarget)) setIsOpen(false);
  }

  async function handleLogout() {
    setIsLoggingOut(true);
    // Leave the page first: on a customer-only page ProtectedRoute would
    // otherwise send the logged-out user to /login instead of home.
    navigate("/");
    try {
      await logout();
      toast.success("You have been logged out.");
    } catch (error) {
      toast.error(error.message);
      setIsLoggingOut(false);
      setIsOpen(false);
    }
  }

  const isAdmin = user.role === ROLES.ADMIN;

  return (
    <div className="account-menu" ref={containerRef} onKeyDown={handleKeyDown} onBlur={handleBlur}>
      <button
        ref={toggleRef}
        type="button"
        className="navbar__link account-menu__toggle"
        aria-expanded={isOpen}
        aria-controls={menuId}
        onClick={() => setIsOpen((open) => !open)}
      >
        <span className="visually-hidden">Account menu for</span> {firstName(user.name)}
      </button>
      {isOpen && (
        <ul id={menuId} className="account-menu__list">
          <li>
            <Link
              to={isAdmin ? "/admin" : "/account"}
              className="account-menu__item"
              onClick={() => setIsOpen(false)}
            >
              {isAdmin ? "Admin panel" : "My account"}
            </Link>
          </li>
          <li>
            <button
              type="button"
              className="account-menu__item"
              onClick={handleLogout}
              disabled={isLoggingOut}
            >
              {isLoggingOut ? "Logging out…" : "Log out"}
            </button>
          </li>
        </ul>
      )}
    </div>
  );
}
