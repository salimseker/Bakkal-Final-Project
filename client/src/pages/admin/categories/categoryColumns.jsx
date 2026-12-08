// Column config of the admin category table (see DataTable).
//   buildCategoryColumns({ onEdit, onDelete })

import { CategoryActions, CategoryNameCell, ProductCountCell } from "./CategoryCells.jsx";

export function buildCategoryColumns({ onEdit, onDelete }) {
  return [
    { key: "name", header: "Name", render: (category) => <CategoryNameCell category={category} /> },
    {
      key: "productCount",
      header: "Visible products",
      align: "end",
      render: (category) => <ProductCountCell category={category} />,
    },
    {
      key: "actions",
      header: "Actions",
      align: "end",
      render: (category) => <CategoryActions category={category} onEdit={onEdit} onDelete={onDelete} />,
    },
  ];
}
