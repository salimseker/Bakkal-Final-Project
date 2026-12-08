// Row of category chips ("All" + every category from GET /api/categories).
// Each chip is a link, so it can be opened in a new tab; the page decides
// where it goes. On phones the row scrolls sideways.
//   <CategoryBar categories={categories} activeSlug="bakery"
//                linkTo={(slug) => `/products?category=${slug}`} />

import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { Skeleton } from "../ui/index.js";
import "./CategoryBar.css";

const SKELETON_CHIPS = 6;
const SCROLL_MARGIN_PX = 16;

function Chip({ to, isActive, icon, children }) {
  return (
    <li>
      <Link
        to={to}
        className={isActive ? "category-bar__chip category-bar__chip--active" : "category-bar__chip"}
        aria-current={isActive ? "true" : undefined}
      >
        {icon && <span aria-hidden="true">{icon}</span>}
        {children}
      </Link>
    </li>
  );
}

export default function CategoryBar({ categories = [], activeSlug = "", isLoading = false, linkTo }) {
  const listRef = useRef(null);

  // On phones the row scrolls sideways: bring the active chip into view.
  useEffect(() => {
    const list = listRef.current;
    const activeChip = list?.querySelector("[aria-current]");
    if (!activeChip) return;
    list.scrollLeft = Math.max(0, activeChip.offsetLeft - SCROLL_MARGIN_PX);
  }, [activeSlug, categories.length]);

  if (isLoading) {
    return (
      <div className="category-bar" aria-hidden="true">
        <ul className="category-bar__list">
          {Array.from({ length: SKELETON_CHIPS }, (_, index) => (
            <li key={index}>
              <Skeleton shape="rect" width={110} height={36} className="category-bar__skeleton" />
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (categories.length === 0) return null;

  return (
    <nav className="category-bar" aria-label="Categories">
      <ul ref={listRef} className="category-bar__list">
        <Chip to={linkTo("")} isActive={!activeSlug}>
          All
        </Chip>
        {categories.map((category) => (
          <Chip key={category.id} to={linkTo(category.slug)} isActive={category.slug === activeSlug} icon={category.icon}>
            {category.name}
          </Chip>
        ))}
      </ul>
    </nav>
  );
}
