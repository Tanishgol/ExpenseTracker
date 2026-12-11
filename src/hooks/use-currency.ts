import { useSettings } from "@/store/settings";
import {
    currencyByCode,
    formatCompactCurrency,
    formatCurrency,
    type CurrencySpec,
} from "@/utils/currency";
import { useMemo } from "react";

export function useCurrency() {
  const { currency } = useSettings();
  const spec: CurrencySpec = currencyByCode(currency);

  return useMemo(
    () => ({
      ...spec,
      format: (amount: number) => formatCurrency(Math.abs(amount), spec),
      formatCompact: (amount: number) => formatCompactCurrency(amount, spec),
    }),
    [spec],
  );
}
