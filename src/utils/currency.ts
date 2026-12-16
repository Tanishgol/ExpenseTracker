export const CURRENCIES = [
  { code: "AUD", symbol: "$", locale: "en-AU", label: "AUD ($)" },
  { code: "USD", symbol: "$", locale: "en-US", label: "USD ($)" },
  { code: "EUR", symbol: "€", locale: "en-IE", label: "EUR (€)" },
  { code: "GBP", symbol: "£", locale: "en-GB", label: "GBP (£)" },
  { code: "INR", symbol: "₹", locale: "en-IN", label: "INR (₹)" },
  { code: "CAD", symbol: "$", locale: "en-CA", label: "CAD ($)" },
  { code: "NZD", symbol: "$", locale: "en-NZ", label: "NZD ($)" },
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number]["code"];
export type CurrencySpec = (typeof CURRENCIES)[number];

const DEFAULT_CURRENCY: CurrencySpec = CURRENCIES[0];

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return CURRENCIES.some((item) => item.code === value);
}

export function currencyByCode(code: string | null | undefined): CurrencySpec {
  return CURRENCIES.find((item) => item.code === code) ?? DEFAULT_CURRENCY;
}

export type DecimalDisplay = "auto" | "always" | "never";

let decimalDisplay: DecimalDisplay = "auto";
let groupDigits = true;

export function setActiveMoneyFormat(next: { decimals: DecimalDisplay; grouping: boolean }) {
  decimalDisplay = next.decimals;
  groupDigits = next.grouping;
}

function fractionDigits(amount: number): 0 | 2 {
  if (decimalDisplay === "always") return 2;
  if (decimalDisplay === "never") return 0;
  return Math.round(Math.abs(amount) * 100) % 100 === 0 ? 0 : 2;
}

function groupedNumber(amount: number, currency: CurrencySpec): string {
  const abs = Math.abs(amount);
  const digits = fractionDigits(abs);
  return new Intl.NumberFormat(currency.locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: groupDigits,
  }).format(abs);
}

/** Display preference only. The stored amount is not converted. */
export function formatCurrency(
  amount: number,
  currency: CurrencySpec = DEFAULT_CURRENCY,
): string {
  if (!Number.isFinite(amount)) return formatCurrency(0, currency);
  const sign = amount < 0 ? "-" : "";
  return `${sign}${currency.code} ${currency.symbol}${groupedNumber(amount, currency)}`;
}

export function formatCompactCurrency(
  amount: number,
  currency: CurrencySpec = DEFAULT_CURRENCY,
): string {
  if (!Number.isFinite(amount)) return formatCompactCurrency(0, currency);
  const sign = amount < 0 ? "-" : "";
  const number = new Intl.NumberFormat(currency.locale, {
    notation: "compact",
    maximumFractionDigits: decimalDisplay === "never" ? 0 : 1,
    useGrouping: groupDigits,
  }).format(Math.abs(amount));
  return `${sign}${currency.symbol}${number}`;
}
