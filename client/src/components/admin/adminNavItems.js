// Sections of the admin panel, in sidebar order. `end` makes the Dashboard
// link active only on /admin itself, not on every /admin/... page.
// `hasWaitingBadge` shows the number of orders waiting for the store.

export const ADMIN_NAV_ITEMS = Object.freeze([
  Object.freeze({ to: "/admin", label: "Dashboard", end: true }),
  Object.freeze({ to: "/admin/products", label: "Products" }),
  Object.freeze({ to: "/admin/low-stock", label: "Low stock" }),
  Object.freeze({ to: "/admin/categories", label: "Categories" }),
  Object.freeze({ to: "/admin/orders", label: "Orders", hasWaitingBadge: true }),
  Object.freeze({ to: "/admin/coupons", label: "Coupons" }),
]);
