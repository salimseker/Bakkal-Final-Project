// Table for admin lists, driven by a columns config.
//   <DataTable
//     caption="Products"
//     columns={[
//       { key: "name", header: "Name", isSortable: true },
//       { key: "price", header: "Price", align: "end", render: (p) => formatMoney(p.price) },
//       { key: "actions", header: "Actions", render: (p) => <Button size="sm">Edit</Button> },
//     ]}
//     rows={products}
//     isLoading={isLoading}
//     emptyMessage="No products match your filters."
//     sort={{ key: "name", direction: "asc" }}
//     onSortChange={(nextSort) => setSort(nextSort)}
//   />
// Column: key, header, render(row) (default: row[key]), align ("start" | "center" |
// "end"), isSortable. Rows need an `id`, or pass getRowKey. Errors are shown by
// the page with <ErrorMessage> instead of the table. On narrow screens the table
// scrolls sideways inside its own box.

import { useId } from "react";
import { Skeleton, classNames } from "../ui/index.js";
import "./DataTable.css";

const DEFAULT_LOADING_ROWS = 5;
const ARIA_SORT = Object.freeze({ asc: "ascending", desc: "descending" });

function defaultRowKey(row) {
  return row.id;
}

function nextSortFor(key, sort) {
  const isSameKey = sort?.key === key;
  return { key, direction: isSameKey && sort.direction === "asc" ? "desc" : "asc" };
}

function cellClassName(column) {
  return classNames("data-table__cell", column.align && `data-table__cell--${column.align}`);
}

function HeaderCell({ column, sort, onSortChange }) {
  const isSorted = sort?.key === column.key;
  const canSort = column.isSortable && onSortChange;

  return (
    <th
      scope="col"
      className={cellClassName(column)}
      aria-sort={canSort ? (isSorted ? ARIA_SORT[sort.direction] : "none") : undefined}
    >
      {canSort ? (
        <button type="button" className="data-table__sort" onClick={() => onSortChange(nextSortFor(column.key, sort))}>
          {column.header}
          <span className="data-table__sort-icon" aria-hidden="true">
            {isSorted ? (sort.direction === "asc" ? "▲" : "▼") : "↕"}
          </span>
        </button>
      ) : (
        column.header
      )}
    </th>
  );
}

function LoadingRows({ columns, count }) {
  return Array.from({ length: count }, (_, index) => (
    <tr key={`loading-${index}`} className="data-table__row">
      {columns.map((column) => (
        <td key={column.key} className={cellClassName(column)}>
          <Skeleton />
        </td>
      ))}
    </tr>
  ));
}

export default function DataTable({
  caption,
  isCaptionVisible = false,
  columns,
  rows = [],
  getRowKey = defaultRowKey,
  isLoading = false,
  loadingRowCount = DEFAULT_LOADING_ROWS,
  emptyMessage = "No results.",
  sort,
  onSortChange,
  className,
}) {
  const captionId = useId();
  const isEmpty = !isLoading && rows.length === 0;

  return (
    <div className={classNames("data-table", className)} role="region" aria-labelledby={captionId} tabIndex={0}>
      <table className="data-table__table" aria-busy={isLoading || undefined}>
        <caption id={captionId} className={isCaptionVisible ? "data-table__caption" : "visually-hidden"}>
          {caption}
        </caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <HeaderCell key={column.key} column={column} sort={sort} onSortChange={onSortChange} />
            ))}
          </tr>
        </thead>
        <tbody>
          {isLoading && <LoadingRows columns={columns} count={loadingRowCount} />}
          {isEmpty && (
            <tr>
              <td colSpan={columns.length} className="data-table__empty">
                {emptyMessage}
              </td>
            </tr>
          )}
          {!isLoading &&
            rows.map((row) => (
              <tr key={getRowKey(row)} className="data-table__row">
                {columns.map((column) => (
                  <td key={column.key} className={cellClassName(column)}>
                    {column.render ? column.render(row) : row[column.key]}
                  </td>
                ))}
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}
