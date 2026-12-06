// Shop footer: short store information and the delivery rules.

import { Link } from "react-router";
import { formatMoney } from "../../utils/money.js";
import { DELIVERY_FEE, FREE_DELIVERY_THRESHOLD, MIN_ORDER_AMOUNT } from "../../utils/constants.js";
import "./Footer.css";

const COPYRIGHT_YEAR = new Date().getFullYear();

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer__inner">
        <div className="footer__brand">
          <Link to="/" className="footer__logo">
            Bakkal
          </Link>
          <p className="footer__text">Your neighborhood market, delivered to your door.</p>
        </div>
        <ul className="footer__rules">
          <li>Minimum order {formatMoney(MIN_ORDER_AMOUNT)}</li>
          <li>
            Delivery {formatMoney(DELIVERY_FEE)}, free from {formatMoney(FREE_DELIVERY_THRESHOLD)}
          </li>
          <li>Pay at the door with cash or card</li>
        </ul>
        <p className="footer__copyright">© {COPYRIGHT_YEAR} Bakkal</p>
      </div>
    </footer>
  );
}
