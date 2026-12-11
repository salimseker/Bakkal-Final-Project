// Heart toggle for one product, on product cards ("icon") and the detail page
// ("full", with text). A guest is sent to login and comes back to this page.
// The state is shown by the heart shape (♡ / ♥) and by text, never by color
// alone, and announced through aria-pressed.

import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useAuth } from "../../hooks/useAuth.js";
import { useToast } from "../../hooks/useToast.js";
import { selectIsFavorite, useFavoritesStore } from "../../store/favoritesStore.js";
import { ROLES } from "../../utils/constants.js";
import { Button } from "../ui/index.js";
import "./FavoriteButton.css";

export default function FavoriteButton({ product, variant = "icon" }) {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const isFavorite = useFavoritesStore(selectIsFavorite(product.id));
  const toggle = useFavoritesStore((state) => state.toggle);
  const [isSaving, setIsSaving] = useState(false);

  // Favorites belong to customers; the admin panel has none.
  if (user?.role === ROLES.ADMIN) return null;

  async function handleClick() {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
      return;
    }
    if (isSaving) return;
    setIsSaving(true);
    try {
      const isNowFavorite = await toggle(product);
      toast.success(
        isNowFavorite ? `${product.name} was added to your favorites.` : `${product.name} was removed from your favorites.`,
      );
    } catch (error) {
      toast.error(error.message);
    } finally {
      setIsSaving(false);
    }
  }

  const heart = <span aria-hidden="true">{isFavorite ? "♥" : "♡"}</span>;

  if (variant === "full") {
    return (
      <Button variant="secondary" onClick={handleClick} aria-pressed={isFavorite} aria-busy={isSaving || undefined}>
        {heart} {isFavorite ? "In your favorites" : "Add to favorites"}
      </Button>
    );
  }

  return (
    <button
      type="button"
      className={isFavorite ? "favorite-button favorite-button--active" : "favorite-button"}
      onClick={handleClick}
      aria-pressed={isFavorite}
      aria-busy={isSaving || undefined}
      aria-label={`Favorite: ${product.name}`}
    >
      {heart}
    </button>
  );
}
