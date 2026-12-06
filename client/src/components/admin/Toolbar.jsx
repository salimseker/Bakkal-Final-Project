// Row above an admin table: filters on the left, actions on the right.
// Wraps onto several lines on narrow screens.
//   <Toolbar actions={<Link to="/admin/products/new" className={buttonClassName()}>New product</Link>}>
//     <Field label="Search" type="search" ... />
//     <Field as="select" label="Category" ...>...</Field>
//   </Toolbar>

import { classNames } from "../ui/index.js";
import "./Toolbar.css";

export default function Toolbar({ children, actions, className }) {
  return (
    <div className={classNames("toolbar", className)}>
      {children && <div className="toolbar__filters">{children}</div>}
      {actions && <div className="toolbar__actions">{actions}</div>}
    </div>
  );
}
