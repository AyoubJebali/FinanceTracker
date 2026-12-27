import { useStore } from '../store/useStore';
import { CURRENCIES } from '../lib/currencies';

export function useCurrency() {
  const currencyCode = useStore((s) => s.currency);
  const currency = CURRENCIES.find((c) => c.code === currencyCode) ?? CURRENCIES[0];

  return {
    symbol: currency.symbol,
    code: currency.code,
    format: (amount: number) => `${currency.symbol}${amount.toFixed(2)}`,
    formatInt: (amount: number) => `${currency.symbol}${Math.round(amount)}`,
  };
}
