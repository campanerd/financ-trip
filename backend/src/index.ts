// Tudo que o frontend pode usar do backend sai por aqui
export { systemClock } from './shared/clock';
export type { Clock } from './shared/clock';
export { DomainError } from './shared/domain-error';
export { add, format, money, subtract, zero } from './shared/money';
export type { Currency, Money } from './shared/money';

export { convert, effectiveRate } from './features/rates/exchange-rate';
export type { ExchangeRate } from './features/rates/exchange-rate';
export { RateService } from './features/rates/rate-service';
export type { RateResult } from './features/rates/rate-service';
export type { FetchJson, RateCache, RateProvider } from './features/rates/rate-provider';

export { defaultSettings, withDisplayCurrency, withFeePercent } from './features/settings/settings';
export type { Settings } from './features/settings/settings';
export { APP_DATA_VERSION, emptyAppData } from './features/data/app-data';
export type { AppData } from './features/data/app-data';
export { backupFileName, exportBackup, importBackup } from './features/data/backup';

export { AwesomeApiRateProvider } from './infrastructure/rates/awesome-api-rate-provider';
export { FallbackRateProvider } from './infrastructure/rates/fallback-rate-provider';
export { FrankfurterRateProvider } from './infrastructure/rates/frankfurter-rate-provider';
export { AppDataRepository } from './infrastructure/storage/app-data-repository';
export { KeyValueRateCache } from './infrastructure/storage/key-value-rate-cache';
export { MemoryStore } from './infrastructure/storage/key-value-store';
export type { KeyValueStore } from './infrastructure/storage/key-value-store';
