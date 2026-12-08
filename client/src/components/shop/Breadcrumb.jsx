// "Home / Products / Dairy & Eggs / Whole Milk" trail. The last item is the
// current page and is not a link.
//   <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "Whole Milk" }]} />

import { Link } from "react-router";
import "./Breadcrumb.css";

export default function Breadcrumb({ items }) {
  return (
    <nav aria-label="Breadcrumb" className="breadcrumb">
      <ol className="breadcrumb__list">
        {items.map((item, index) => {
          const isCurrent = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="breadcrumb__item">
              {isCurrent || !item.to ? (
                <span aria-current={isCurrent ? "page" : undefined}>{item.label}</span>
              ) : (
                <Link to={item.to}>{item.label}</Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
