// Browser tab titles: "<page heading> · Bakkal" in the shop and
// "<page heading> · Bakkal Admin" in the management panel. A heading that
// already names the shop ("Welcome to Bakkal") is used as it is.

export const SITE_NAME = "Bakkal";
export const ADMIN_SITE_NAME = "Bakkal Admin";

export function pageTitle(heading, pathname) {
  const siteName = pathname.startsWith("/admin") ? ADMIN_SITE_NAME : SITE_NAME;
  const text = (heading ?? "").replace(/\s+/g, " ").trim();
  if (!text) return siteName;
  return text.includes(SITE_NAME) ? text : `${text} · ${siteName}`;
}
