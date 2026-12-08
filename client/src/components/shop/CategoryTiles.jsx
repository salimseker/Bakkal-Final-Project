// Grid of category tiles for the home page. Each tile opens the product list
// filtered by that category.
//   <CategoryTiles categories={categories} isLoading={false} />

import { Link } from "react-router";
import { Skeleton } from "../ui/index.js";
import "./CategoryTiles.css";

const SKELETON_TILES = 8;

function productCountLabel(count) {
  return count === 1 ? "1 product" : `${count} products`;
}

export default function CategoryTiles({ categories = [], isLoading = false }) {
  if (isLoading) {
    return (
      <ul className="category-tiles" aria-hidden="true">
        {Array.from({ length: SKELETON_TILES }, (_, index) => (
          <li key={index}>
            <Skeleton shape="rect" height={104} className="category-tiles__skeleton" />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <ul className="category-tiles">
      {categories.map((category) => (
        <li key={category.id}>
          <Link to={`/products?category=${encodeURIComponent(category.slug)}`} className="category-tiles__tile">
            <span className="category-tiles__icon" aria-hidden="true">
              {category.icon}
            </span>
            <span className="category-tiles__name">{category.name}</span>
            <span className="category-tiles__count">{productCountLabel(category.productCount)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
