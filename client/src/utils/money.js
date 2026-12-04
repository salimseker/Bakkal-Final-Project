// Money is an integer number of kuruş everywhere (₺1 = 100 kuruş). Format it
// only for display, never store or send the formatted string.

const KURUS_PER_LIRA = 100;

const moneyFormatter = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });

/** formatMoney(4250) → "₺42,50" */
export function formatMoney(kurus) {
  const amount = Number.isFinite(kurus) ? kurus : 0;
  return moneyFormatter.format(amount / KURUS_PER_LIRA);
}

/** Lira (e.g. from a URL or price filter) → integer kuruş; null when not a valid amount. */
export function liraToKurus(lira) {
  if (lira === null || lira === undefined || lira === "") return null;
  const amount = Number(lira);
  if (!Number.isFinite(amount) || amount < 0) return null;
  return Math.round(amount * KURUS_PER_LIRA);
}

/** Integer kuruş → lira number (e.g. for a price filter input). */
export function kurusToLira(kurus) {
  return kurus / KURUS_PER_LIRA;
}
