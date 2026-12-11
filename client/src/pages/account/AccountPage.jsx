// /account (customers only): profile (name, phone) and password change.
// TODO(day 9): add the address section (AddressCard, AddressForm).

import ProfileForm from "./ProfileForm.jsx";
import PasswordForm from "./PasswordForm.jsx";
import "./AccountPages.css";

export default function AccountPage() {
  return (
    <div className="container account-page">
      <header className="account-page__header">
        <h1 className="account-page__title">My account</h1>
      </header>
      <div className="account-page__sections">
        <ProfileForm />
        <PasswordForm />
      </div>
    </div>
  );
}
