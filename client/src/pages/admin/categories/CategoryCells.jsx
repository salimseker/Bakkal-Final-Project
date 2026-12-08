// Cells of the admin category table, used by categoryColumns.jsx.

import { Link } from "react-router";
import { Button } from "../../../components/ui/index.js";

const DEFAULT_ICON = "🏷️";

export function CategoryNameCell({ category }) {
  return (
    <span className="category-name">
      <span className="category-name__icon" aria-hidden="true">
        {category.icon || DEFAULT_ICON}
      </span>
      {category.name}
    </span>
  );
}

// Opens the product list filtered by this category (hidden products included).
export function ProductCountCell({ category }) {
  return (
    <Link to={`/admin/products?category=${category.id}`} aria-label={`${category.productCount} visible products in ${category.name}`}>
      {category.productCount}
    </Link>
  );
}

export function CategoryActions({ category, onEdit, onDelete }) {
  return (
    <div className="category-actions">
      <Button variant="secondary" size="sm" onClick={() => onEdit(category)} aria-label={`Edit ${category.name}`}>
        Edit
      </Button>
      <Button variant="ghost" size="sm" onClick={() => onDelete(category)} aria-label={`Delete ${category.name}`}>
        Delete
      </Button>
    </div>
  );
}
