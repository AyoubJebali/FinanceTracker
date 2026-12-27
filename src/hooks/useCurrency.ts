import { useStore } from '../store/useStore';
import { CURRENCIES } from '../lib/currencies';

const twoDecimals = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function useCurrency() {
  const currencyCode = useStore((s) => s.currency);
  const currency = CURRENCIES.find((c) => c.code === currencyCode) ?? CURRENCIES[0];

  return {
    symbol: currency.symbol,
    code: currency.code,
    format: (amount: number) => `${currency.symbol}${twoDecimals.format(amount)}`,
    formatInt: (amount: number) => `${currency.symbol}${Math.round(amount)}`,
  };
}
