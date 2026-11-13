import { useMemo } from "react";
import { useSettings } from "@/store/settings";
import {
  currencyByCode,
  formatCompactCurrency,
  formatCurrency,
  formatCurrencyMagnitude,
  type CurrencySpec,
} from "@/utils/currency";

export function useCurrency() {
  const { currency } = useSettings();
  const spec: CurrencySpec = currencyByCode(currency);

  return useMemo(
    () => ({
      ...spec,
      format: (amount: number) => formatCurrencyMagnitude(amount, spec),
      formatSigned: (amount: number) => formatCurrency(amount, spec),
      formatCompact: (amount: number) => formatCompactCurrency(amount, spec),
    }),
    [spec],
  );
}
