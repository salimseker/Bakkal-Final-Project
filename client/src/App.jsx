// Root component. The shop and the admin panel keep their routes in separate
// files so they can be developed in parallel; providers are added here.

import { Routes } from "react-router";
import RouteAnnouncer from "./components/ui/RouteAnnouncer.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { ToastProvider } from "./context/ToastContext.jsx";
import adminRoutes from "./routes/adminRoutes.jsx";
import shopRoutes from "./routes/shopRoutes.jsx";

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <RouteAnnouncer />
        <Routes>
          {shopRoutes}
          {adminRoutes}
        </Routes>
      </AuthProvider>
    </ToastProvider>
  );
}
