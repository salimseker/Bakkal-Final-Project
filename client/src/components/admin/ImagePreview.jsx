// Preview of the image URL typed into the product form. Shows a note instead
// of a broken picture when the URL is not valid or the image does not load.

import { useState } from "react";
import { isHttpUrl } from "./productFormValues.js";

export default function ImagePreview({ url }) {
  const [failedUrl, setFailedUrl] = useState(null);
  const trimmedUrl = url.trim();

  if (trimmedUrl === "") {
    return <p className="image-preview image-preview--empty">No image yet. The shop shows a placeholder.</p>;
  }
  if (!isHttpUrl(trimmedUrl)) return null;
  if (failedUrl === trimmedUrl) {
    return (
      <p className="image-preview image-preview--empty" role="status">
        The image could not be loaded from this URL.
      </p>
    );
  }

  return (
    <figure className="image-preview">
      <img src={trimmedUrl} alt="Preview of the product image" onError={() => setFailedUrl(trimmedUrl)} />
    </figure>
  );
}
