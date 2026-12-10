// Turns a barcode lookup result into product form values, and finds the
// fields where it would replace something the admin already typed.

// European packs often add the "estimated" sign to the quantity: "400 g ℮", sometimes typed as "400 g e".
const ESTIMATED_SIGN = /\s+(℮|e)$/u;

/** "Whole Milk" + "1 L" → "Whole Milk 1 L" (the quantity is left out when the name already has it). */
function nameWithQuantity(name, rawQuantity) {
  if (!name) return null;
  const quantity = rawQuantity?.replace(ESTIMATED_SIGN, "").trim();
  if (!quantity || name.toLowerCase().includes(quantity.toLowerCase())) return name;
  return `${name} ${quantity}`;
}

/** Lookup result → only the form fields it has a value for. */
export function barcodeInfoToValues(info) {
  const candidates = {
    barcode: info.barcode,
    name: nameWithQuantity(info.name, info.quantity),
    brand: info.brand,
    imageUrl: info.imageUrl,
  };
  return Object.fromEntries(Object.entries(candidates).filter(([, value]) => Boolean(value)));
}

/** Fields that already hold a different, non-empty value. */
export function conflictingFields(currentValues, fills) {
  return Object.keys(fills).filter((field) => {
    const current = currentValues[field].trim();
    return current !== "" && current !== fills[field];
  });
}

/** Only the fills for fields that are still empty. */
export function onlyEmptyFields(currentValues, fills) {
  return Object.fromEntries(Object.entries(fills).filter(([field]) => currentValues[field].trim() === ""));
}
