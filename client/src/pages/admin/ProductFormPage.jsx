// /admin/products/new and /admin/products/:id/edit. Loads the categories (and
// the product when editing), then shows ProductForm. After saving it goes back
// to the product list with a toast. When editing, the product can also be
// deleted (or hidden, when it was ordered) from here.

import { Link, useNavigate, useParams } from "react-router";
import { createAdminProduct, getAdminProduct, replaceAdminProduct } from "../../api/admin/products.js";
import { listCategories } from "../../api/catalog.js";
import DeleteProductSection from "../../components/admin/DeleteProductSection.jsx";
import ProductForm from "../../components/admin/ProductForm.jsx";
import { EMPTY_PRODUCT_FORM, productToFormValues } from "../../components/admin/productFormValues.js";
import { EmptyState, ErrorMessage, Spinner, buttonClassName } from "../../components/ui/index.js";
import { useApi } from "../../hooks/useApi.js";
import { useToast } from "../../hooks/useToast.js";

const PRODUCTS_PATH = "/admin/products";

function NotFound() {
  return (
    <EmptyState
      title="Product not found"
      description="It may have been deleted, or the link is wrong."
      action={
        <Link to={PRODUCTS_PATH} className={buttonClassName({ variant: "secondary" })}>
          Back to products
        </Link>
      }
    />
  );
}

// Loads what the form needs; `productId` is null for a new product.
function useFormData(productId) {
  const categories = useApi((signal) => listCategories({ signal }), []);
  const product = useApi((signal) => (productId ? getAdminProduct(productId, { signal }) : null), [productId]);
  return {
    categories: categories.data,
    product: product.data,
    error: categories.error ?? product.error,
    isLoading: categories.isLoading || product.isLoading,
    reload: () => {
      categories.reload();
      product.reload();
    },
  };
}

function FormBody({ productId, data }) {
  const navigate = useNavigate();
  const toast = useToast();

  if (data.isLoading) return <Spinner label="Loading the form…" />;
  if (data.error?.status === 404) return <NotFound />;
  if (data.error) {
    return <ErrorMessage title="Could not load the form" message={data.error.message} onRetry={data.reload} />;
  }

  function handleSaved(saved) {
    toast.success(productId ? `${saved.name} was saved.` : `${saved.name} was created.`);
    navigate(PRODUCTS_PATH);
  }

  const backToList = () => navigate(PRODUCTS_PATH);

  return (
    <>
      <ProductForm
        initialValues={data.product ? productToFormValues(data.product) : EMPTY_PRODUCT_FORM}
        categories={data.categories ?? []}
        submitLabel={productId ? "Save changes" : "Create product"}
        onSubmit={(body) => (productId ? replaceAdminProduct(productId, body) : createAdminProduct(body))}
        onSaved={handleSaved}
        cancelTo={PRODUCTS_PATH}
      />
      {data.product && <DeleteProductSection product={data.product} onDeleted={backToList} onHidden={backToList} />}
    </>
  );
}

export default function ProductFormPage() {
  const { id = null } = useParams();
  const data = useFormData(id);
  const title = id ? `Edit ${data.product?.name ?? "product"}` : "New product";

  return (
    <div className="stack">
      <h1>{title}</h1>
      {/* A new key per product, so switching products never keeps old typing. */}
      <FormBody key={id ?? "new"} productId={id} data={data} />
    </div>
  );
}
