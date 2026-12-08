// Admin categories: list with product counts, create and edit in a dialog,
// delete after a confirmation (only empty categories can be deleted).

import { useState } from "react";
import { deleteCategory } from "../../api/admin/categories.js";
import { listCategories } from "../../api/catalog.js";
import DataTable from "../../components/admin/DataTable.jsx";
import Toolbar from "../../components/admin/Toolbar.jsx";
import { Button, ConfirmDialog, ErrorMessage } from "../../components/ui/index.js";
import { useApi } from "../../hooks/useApi.js";
import { useToast } from "../../hooks/useToast.js";
import CategoryFormModal from "./categories/CategoryFormModal.jsx";
import { buildCategoryColumns } from "./categories/categoryColumns.jsx";
import "./CategoriesPage.css";

const LOAD_ERROR_TITLE = "Could not load categories";
const CLOSED_FORM = Object.freeze({ isOpen: false, category: null });

// The table counts visible products only, so a category that shows 0 can still
// be refused because of its hidden products: say so.
function deleteErrorMessage(error, category) {
  if (error.code !== "CATEGORY_NOT_EMPTY") return error.message;
  return `${category.name} still has products (hidden ones count too). Move or delete them first.`;
}

export default function CategoriesPage() {
  const toast = useToast();
  const { data: categories, error, isLoading, reload } = useApi((signal) => listCategories({ signal }), []);
  const [form, setForm] = useState(CLOSED_FORM);
  const [categoryToDelete, setCategoryToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  function handleSaved(saved) {
    toast.success(form.category ? `${saved.name} was saved.` : `${saved.name} was created.`);
    setForm(CLOSED_FORM);
    reload();
  }

  async function handleDelete() {
    setIsDeleting(true);
    try {
      await deleteCategory(categoryToDelete.id);
      toast.success(`${categoryToDelete.name} was deleted.`);
    } catch (deleteError) {
      toast.error(deleteErrorMessage(deleteError, categoryToDelete));
    } finally {
      setIsDeleting(false);
      setCategoryToDelete(null);
      reload();
    }
  }

  const columns = buildCategoryColumns({
    onEdit: (category) => setForm({ isOpen: true, category }),
    onDelete: setCategoryToDelete,
  });

  return (
    <div className="categories-page stack">
      <h1>Categories</h1>

      <Toolbar actions={<Button onClick={() => setForm({ isOpen: true, category: null })}>New category</Button>}>
        <p className="categories-page__intro">Categories group the products in the shop.</p>
      </Toolbar>

      {error ? (
        <ErrorMessage title={LOAD_ERROR_TITLE} message={error.message} onRetry={reload} />
      ) : (
        <DataTable
          caption="Categories"
          columns={columns}
          rows={categories ?? []}
          // Keep the rows on screen while the list refreshes after a change.
          isLoading={isLoading && categories === null}
          emptyMessage="No categories yet. Add the first one with “New category”."
        />
      )}

      {form.isOpen && (
        <CategoryFormModal category={form.category} onClose={() => setForm(CLOSED_FORM)} onSaved={handleSaved} />
      )}

      <ConfirmDialog
        isOpen={categoryToDelete !== null}
        title={`Delete ${categoryToDelete?.name ?? "category"}?`}
        message="Only a category without products can be deleted. This cannot be undone."
        confirmLabel="Delete category"
        cancelLabel="Keep category"
        isConfirming={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setCategoryToDelete(null)}
      />
    </div>
  );
}
