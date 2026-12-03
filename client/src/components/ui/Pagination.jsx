// Page navigation: Previous, page numbers (with … for gaps) and Next.
// Works directly with the API's list meta ({ page, totalPages }).
// Renders nothing when there is only one page.
//   <Pagination page={meta.page} totalPages={meta.totalPages}
//               onChange={(nextPage) => setSearchParams({ ...filters, page: nextPage })} />

import { classNames } from "./classNames.js";
import { getPaginationItems } from "./paginationItems.js";
import "./Pagination.css";

export default function Pagination({ page, totalPages, onChange, siblingCount = 1, label = "Pagination", className }) {
  if (!totalPages || totalPages <= 1) return null;

  const isFirst = page <= 1;
  const isLast = page >= totalPages;
  const items = getPaginationItems(page, totalPages, siblingCount);

  return (
    <nav className={classNames("pagination", className)} aria-label={label}>
      <ul className="pagination__list">
        <li>
          <button
            type="button"
            className="pagination__button pagination__button--step"
            onClick={() => onChange(page - 1)}
            disabled={isFirst}
          >
            <span aria-hidden="true">‹ </span>Previous
          </button>
        </li>

        {items.map((item) =>
          typeof item === "number" ? (
            <li key={item}>
              <button
                type="button"
                className="pagination__button"
                onClick={() => onChange(item)}
                aria-current={item === page ? "page" : undefined}
                aria-label={`Page ${item}`}
              >
                {item}
              </button>
            </li>
          ) : (
            <li key={item} className="pagination__ellipsis" aria-hidden="true">
              …
            </li>
          ),
        )}

        <li>
          <button
            type="button"
            className="pagination__button pagination__button--step"
            onClick={() => onChange(page + 1)}
            disabled={isLast}
          >
            Next<span aria-hidden="true"> ›</span>
          </button>
        </li>
      </ul>
    </nav>
  );
}
