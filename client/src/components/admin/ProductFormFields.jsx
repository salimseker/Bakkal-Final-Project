// The three groups of fields of ProductForm. Each gets the form values, the
// field errors and the change handler; names match the API body fields.

import { Field } from "../ui/index.js";
import BarcodeLookup from "./BarcodeLookup.jsx";
import ImagePreview from "./ImagePreview.jsx";
import {
  BRAND_MAX_LENGTH,
  DESCRIPTION_MAX_LENGTH,
  IMAGE_URL_MAX_LENGTH,
  PRODUCT_NAME_MAX_LENGTH,
  PRODUCT_UNITS,
} from "./productFormValues.js";
import { MAX_STOCK } from "./parseStock.js";

function Section({ title, children }) {
  return (
    <fieldset className="product-form__section">
      <legend className="product-form__legend">{title}</legend>
      <div className="product-form__grid">{children}</div>
    </fieldset>
  );
}

export function BasicFields({ values, errors, onChange, categories }) {
  return (
    <Section title="Product">
      <Field
        label="Name"
        name="name"
        value={values.name}
        onChange={onChange}
        error={errors.name}
        maxLength={PRODUCT_NAME_MAX_LENGTH}
        required
        className="product-form__wide"
      />
      <Field
        label="Brand"
        name="brand"
        value={values.brand}
        onChange={onChange}
        error={errors.brand}
        maxLength={BRAND_MAX_LENGTH}
        hint="Optional"
      />
      <Field
        as="select"
        label="Category"
        name="categoryId"
        value={values.categoryId}
        onChange={onChange}
        error={errors.categoryId}
        required
      >
        <option value="">Choose a category</option>
        {categories.map((category) => (
          <option key={category.id} value={String(category.id)}>
            {category.name}
          </option>
        ))}
      </Field>
      <Field
        as="select"
        label="Unit"
        name="unit"
        value={values.unit}
        onChange={onChange}
        error={errors.unit}
        hint="How the product is sold"
        required
      >
        <option value="">Choose a unit</option>
        {PRODUCT_UNITS.map((unit) => (
          <option key={unit} value={unit}>
            {unit}
          </option>
        ))}
      </Field>
      <Field
        as="textarea"
        label="Description"
        name="description"
        value={values.description}
        onChange={onChange}
        error={errors.description}
        maxLength={DESCRIPTION_MAX_LENGTH}
        rows={4}
        hint={`Optional, up to ${DESCRIPTION_MAX_LENGTH} characters`}
        className="product-form__wide"
      />
    </Section>
  );
}

export function PriceStockFields({ values, errors, onChange }) {
  return (
    <Section title="Price and stock">
      <Field
        label="Price (₺)"
        name="price"
        value={values.price}
        onChange={onChange}
        error={errors.price}
        inputMode="decimal"
        placeholder="0.00"
        hint="In lira, e.g. 42.50"
        required
      />
      <Field
        label="Discount price (₺)"
        name="discountPrice"
        value={values.discountPrice}
        onChange={onChange}
        error={errors.discountPrice}
        inputMode="decimal"
        placeholder="0.00"
        hint="Optional, lower than the price. Shown with the old price crossed out."
      />
      <Field
        label="Stock"
        name="stock"
        type="number"
        min={0}
        max={MAX_STOCK}
        step={1}
        value={values.stock}
        onChange={onChange}
        error={errors.stock}
        inputMode="numeric"
        required
      />
      <Field
        label="Low-stock limit"
        name="lowStockThreshold"
        type="number"
        min={0}
        step={1}
        value={values.lowStockThreshold}
        onChange={onChange}
        error={errors.lowStockThreshold}
        inputMode="numeric"
        hint="The product counts as low stock at or below this number"
        required
      />
    </Section>
  );
}

export function BarcodeFields({ values, errors, onChange, onBarcodeFound }) {
  return (
    <Section title="Barcode">
      <BarcodeLookup value={values.barcode} error={errors.barcode} onChange={onChange} onFound={onBarcodeFound} />
    </Section>
  );
}

export function ImageVisibilityFields({ values, errors, onChange }) {
  return (
    <Section title="Image and visibility">
      <Field
        label="Image URL"
        name="imageUrl"
        type="url"
        value={values.imageUrl}
        onChange={onChange}
        error={errors.imageUrl}
        maxLength={IMAGE_URL_MAX_LENGTH}
        placeholder="https://…"
        hint="Optional"
      />
      <div className="product-form__wide">
        <ImagePreview url={values.imageUrl} />
      </div>
      <label className="product-form__check product-form__wide">
        <input type="checkbox" name="isActive" checked={values.isActive} onChange={onChange} />
        Visible in the shop
      </label>
    </Section>
  );
}
