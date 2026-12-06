// Product photo with a neutral placeholder when there is no image URL or the
// image fails to load (external links can break).
//   <ProductImage src={product.imageUrl} alt={product.name} />

import { useState } from "react";
import "./ProductImage.css";

export default function ProductImage({ src, alt, className = "" }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const hasImage = Boolean(src) && failedSrc !== src;

  if (!hasImage) {
    return (
      <div className={`product-image product-image--placeholder ${className}`} role="img" aria-label={alt}>
        <span aria-hidden="true">🛒</span>
      </div>
    );
  }

  return (
    <img
      className={`product-image ${className}`}
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailedSrc(src)}
    />
  );
}
