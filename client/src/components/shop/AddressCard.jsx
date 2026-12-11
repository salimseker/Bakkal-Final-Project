// One saved address: title, a "Default" badge (text, not only color), the
// district / city line and the full address. Buttons go in `actions`.
//   <AddressCard address={address} actions={<Button size="sm">Edit</Button>} />

import { Badge } from "../ui/index.js";
import "./AddressCard.css";

export function AddressLines({ address }) {
  return (
    <>
      <span className="address-card__line">{address.fullAddress}</span>
      <span className="address-card__line address-card__place">
        {address.district} / {address.city}
      </span>
    </>
  );
}

export default function AddressCard({ address, actions }) {
  return (
    <article className="address-card" aria-label={`Address: ${address.title}`}>
      <header className="address-card__header">
        <h3 className="address-card__title">{address.title}</h3>
        {address.isDefault && <Badge tone="success">Default</Badge>}
      </header>
      <p className="address-card__text">
        <AddressLines address={address} />
      </p>
      {actions && <div className="address-card__actions">{actions}</div>}
    </article>
  );
}
