// Barcode field with a "Look up" button. Asks our server for the product's
// name, brand and image and hands them to `onFound(info)`; when nothing can be
// found it says so and the admin fills the form by hand.
//   <BarcodeLookup value={values.barcode} error={errors.barcode} onChange={handleChange} onFound={fill} />

import { useState } from "react";
import { lookupBarcode } from "../../api/admin/barcode.js";
import { Button, Field } from "../ui/index.js";

const BARCODE_PATTERN = /^\d{8,14}$/;
const FILL_BY_HAND = "Fill in the fields by hand.";

const LOOKUP_MESSAGES = Object.freeze({
  BARCODE_NOT_FOUND: `No product was found for this barcode. ${FILL_BY_HAND}`,
  EXTERNAL_API_TIMEOUT: `The product database did not answer in time. Try again, or ${FILL_BY_HAND.toLowerCase()}`,
  EXTERNAL_API_ERROR: `The product database is not available right now. ${FILL_BY_HAND}`,
});

function messageFor(error) {
  return LOOKUP_MESSAGES[error.code] ?? `${error.message} ${FILL_BY_HAND}`;
}

export default function BarcodeLookup({ value, error, onChange, onFound }) {
  const [isLooking, setIsLooking] = useState(false);
  const [notice, setNotice] = useState(null);
  const code = value.trim();

  async function handleLookup() {
    if (!BARCODE_PATTERN.test(code)) {
      setNotice({ isError: true, text: "Enter 8 to 14 digits first." });
      return;
    }
    setIsLooking(true);
    setNotice(null);
    try {
      const info = await lookupBarcode(code);
      setNotice({ isError: false, text: `Found ${info.name ?? "a product"}. Check the filled fields before saving.` });
      onFound(info);
    } catch (lookupError) {
      setNotice({ isError: true, text: messageFor(lookupError) });
    } finally {
      setIsLooking(false);
    }
  }

  // Enter in the barcode box looks the code up instead of saving the form.
  function handleKeyDown(event) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    handleLookup();
  }

  return (
    <div className="barcode-lookup product-form__wide">
      <div className="barcode-lookup__row">
        <Field
          label="Barcode"
          name="barcode"
          value={value}
          onChange={onChange}
          onKeyDown={handleKeyDown}
          error={error}
          inputMode="numeric"
          autoComplete="off"
          hint="Optional, 8 to 14 digits, unique. Look it up to fill the name, brand and image."
          className="barcode-lookup__field"
        />
        <Button variant="secondary" onClick={handleLookup} isLoading={isLooking}>
          Look up
        </Button>
      </div>
      <p
        className={notice?.isError ? "barcode-lookup__notice barcode-lookup__notice--error" : "barcode-lookup__notice"}
        role="status"
      >
        {notice?.text}
      </p>
    </div>
  );
}
