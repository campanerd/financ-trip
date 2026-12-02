import { type Currency, FOREIGN_CURRENCIES, type ForeignCurrency } from '@financ-trip/backend';

// Como cada moeda aparece nos textos: símbolo (igual ao do valor formatado), nome e "cotação do ..."
export type CurrencyInfo = {
  symbol: string;
  name: string;
  plural: string;
  of: string;
};

export const currencyInfo: Record<Currency, CurrencyInfo> = {
  BRL: { symbol: 'R$', name: 'Real', plural: 'Reais', of: 'do real' },
  EUR: { symbol: '€', name: 'Euro', plural: 'Euros', of: 'do euro' },
  USD: { symbol: 'US$', name: 'Dólar americano', plural: 'Dólares', of: 'do dólar' },
  GBP: { symbol: '£', name: 'Libra esterlina', plural: 'Libras', of: 'da libra' },
  CAD: {
    symbol: 'CA$',
    name: 'Dólar canadense',
    plural: 'Dólares canadenses',
    of: 'do dólar canadense',
  },
  AUD: {
    symbol: 'AU$',
    name: 'Dólar australiano',
    plural: 'Dólares australianos',
    of: 'do dólar australiano',
  },
  CHF: { symbol: 'CHF', name: 'Franco suíço', plural: 'Francos suíços', of: 'do franco suíço' },
};

// Na ordem da escolha do destino
export const foreignCurrencies: readonly ForeignCurrency[] = FOREIGN_CURRENCIES;
