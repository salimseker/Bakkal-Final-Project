// Button with four variants and three sizes.
//   <Button onClick={save}>Save</Button>
//   <Button variant="secondary" size="sm">Cancel</Button>
//   <Button variant="danger" isLoading={isDeleting}>Delete</Button>
//   <Button type="submit" isFullWidth>Log in</Button>
// variant: "primary" | "secondary" | "danger" | "ghost"   size: "sm" | "md" | "lg"
// For a link that looks like a button, use buttonClassName() on a <Link>.

import Spinner from "./Spinner.jsx";
import { buttonClassName } from "./buttonClassName.js";
import { classNames } from "./classNames.js";

export default function Button({
  variant = "primary",
  size = "md",
  type = "button",
  isLoading = false,
  isFullWidth = false,
  disabled = false,
  className,
  children,
  ...rest
}) {
  return (
    <button
      type={type}
      className={buttonClassName({
        variant,
        size,
        isFullWidth,
        className: classNames(isLoading && "btn--loading", className),
      })}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      {...rest}
    >
      {isLoading && <Spinner size="sm" label={null} />}
      {children}
    </button>
  );
}
