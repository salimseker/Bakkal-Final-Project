// Column config of the admin product table (see DataTable).
//   buildProductColumns({ pendingIds, onSaveStock, onToggleVisibility })

import QuickStockForm from "../../../components/admin/QuickStockForm.jsx";
import { NameCell, PriceCell, ProductThumb, RowActions, VisibilityBadge } from "./ProductCells.jsx";

export function buildProductColumns({ pendingIds, onSaveStock, onToggleVisibility }) {
  const isPending = (product) => pendingIds.includes(product.id);

  return [
    { key: "image", header: "Image", render: (product) => <ProductThumb product={product} /> },
    { key: "name", header: "Name", render: (product) => <NameCell product={product} /> },
    { key: "category", header: "Category", render: (product) => product.category?.name ?? "–" },
    { key: "price", header: "Price", align: "end", render: (product) => <PriceCell product={product} /> },
    {
      key: "stock",
      header: "Stock",
      render: (product) => <QuickStockForm product={product} isSaving={isPending(product)} onSave={onSaveStock} />,
    },
    { key: "visibility", header: "Visibility", render: (product) => <VisibilityBadge product={product} /> },
    {
      key: "actions",
      header: "Actions",
      render: (product) => (
        <RowActions product={product} isPending={isPending(product)} onToggleVisibility={onToggleVisibility} />
      ),
    },
  ];
}
