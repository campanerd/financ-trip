import { DomainError } from '../../shared/domain-error';
import { type IsoDate, isIsoDate } from '../../shared/iso-date';
import { type Currency, type ForeignCurrency, isForeignCurrency } from '../../shared/money';
import { isRecord } from '../../shared/parse';

export type Settings = {
  // Moeda em que o app inteiro é mostrado (botão de moeda no topo): o real ou qualquer moeda de
  // fora, mesmo que não seja a do destino. Só muda a exibição: os valores continuam como foram salvos
  readonly displayCurrency: Currency;
  // Moeda de fora do app (a do destino da viagem): é a única, além do real, nos valores salvos
  readonly foreignCurrency: ForeignCurrency;
  // Taxa de câmbio em % (IOF, corretora, Wise), somada à cotação
  readonly feePercent: number;
  // Dia do último backup exportado (some quando nunca houve)
  readonly lastBackupAt?: IsoDate;
};

export const defaultSettings: Settings = {
  displayCurrency: 'BRL',
  foreignCurrency: 'EUR',
  feePercent: 0,
};

export function withDisplayCurrency(settings: Settings, currency: Currency): Settings {
  if (currency !== 'BRL' && !isForeignCurrency(currency)) {
    throw new DomainError('Moeda de exibição inválida.');
  }
  return { ...settings, displayCurrency: currency };
}

// Troca a moeda de fora; quem via tudo na moeda antiga passa a ver na nova, e quem via em outra
// moeda continua nela
export function withForeignCurrency(settings: Settings, currency: ForeignCurrency): Settings {
  return {
    ...settings,
    foreignCurrency: currency,
    displayCurrency:
      settings.displayCurrency === settings.foreignCurrency ? currency : settings.displayCurrency,
  };
}

export function withFeePercent(settings: Settings, feePercent: number): Settings {
  if (!Number.isFinite(feePercent) || feePercent < 0 || feePercent > 100) {
    throw new DomainError('A taxa de câmbio deve ficar entre 0% e 100%.');
  }
  return { ...settings, feePercent };
}

export function withLastBackup(settings: Settings, date: IsoDate): Settings {
  return { ...settings, lastBackupAt: date };
}

// Ajustes salvos: o que estiver faltando ou estranho volta para o padrão, sem perder o resto.
// Dados de antes da escolha da moeda não têm `foreignCurrency`: eram sempre em euro.
export function parseSettings(raw: unknown): Settings {
  if (!isRecord(raw)) {
    return defaultSettings;
  }
  const fee = raw.feePercent;
  const foreignCurrency = isForeignCurrency(raw.foreignCurrency)
    ? raw.foreignCurrency
    : defaultSettings.foreignCurrency;
  return {
    displayCurrency: isForeignCurrency(raw.displayCurrency)
      ? raw.displayCurrency
      : defaultSettings.displayCurrency,
    foreignCurrency,
    feePercent:
      typeof fee === 'number' && Number.isFinite(fee) && fee >= 0 && fee <= 100
        ? fee
        : defaultSettings.feePercent,
    ...(isIsoDate(raw.lastBackupAt) ? { lastBackupAt: raw.lastBackupAt } : {}),
  };
}
