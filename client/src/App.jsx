// Root component. The shop and the admin panel keep their routes in separate
// files so they can be developed in parallel; providers are added here.

import { Routes } from "react-router";
import adminRoutes from "./routes/adminRoutes.jsx";
import shopRoutes from "./routes/shopRoutes.jsx";

export default function App() {
  return (
    <Routes>
      {shopRoutes}
      {adminRoutes}
    </Routes>
  );
}
