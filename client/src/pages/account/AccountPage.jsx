// /account (customers only): profile (name, phone), password change and the
// saved delivery addresses.

import AddressSection from "./AddressSection.jsx";
import PasswordForm from "./PasswordForm.jsx";
import ProfileForm from "./ProfileForm.jsx";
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
        <AddressSection />
      </div>
    </div>
  );
}
