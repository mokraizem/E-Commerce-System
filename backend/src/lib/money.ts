/** Where the market is, and the money it uses. */
export const COUNTRY = { code: "ps", name: "Palestine" };
export const CURRENCY = "ils";

const signs: Record<string, string> = { ils: "₪", usd: "$" };

/** "₪24" or "₪24.50". Orders from before the market moved to shekels stay in the money they were paid in. */
export function money(amount: unknown, currency = CURRENCY) {
  const value = Number(amount);
  const sign = signs[currency] ?? `${currency.toUpperCase()} `;
  return `${sign}${value.toFixed(value % 1 ? 2 : 0)}`;
}

export const countryName = (code?: string | null) =>
  code === COUNTRY.code ? COUNTRY.name : code?.toUpperCase();
