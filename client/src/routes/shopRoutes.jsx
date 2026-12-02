// Shop and account routes. Placeholder until the shop pages are built.

import { Route } from "react-router";
import PlaceholderPage from "../pages/PlaceholderPage.jsx";

const shopRoutes = (
  <>
    <Route path="/" element={<PlaceholderPage title="Bakkal" />} />
    <Route path="*" element={<PlaceholderPage title="Page not found" />} />
  </>
);

export default shopRoutes;
