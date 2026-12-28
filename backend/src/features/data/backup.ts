import type { Clock } from '../../shared/clock';
import { DomainError } from '../../shared/domain-error';
import { daysBetween, type IsoDate, todayIso } from '../../shared/iso-date';
import { isRecord } from '../../shared/parse';
import { type AppData, parseAppData } from './app-data';

const APP = 'MetaTrip';

// Arquivo de backup: JSON legível, com uma marca para reconhecer que é do MetaTrip
export function exportBackup(data: AppData, clock: Clock): string {
  return JSON.stringify({ app: APP, exportedAt: clock().toISOString(), data }, null, 2);
}

export function importBackup(text: string): AppData {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new DomainError('O arquivo não é um backup válido do MetaTrip.');
  }
  if (!isRecord(raw) || raw.app !== APP) {
    throw new DomainError('O arquivo não é um backup válido do MetaTrip.');
  }
  return parseAppData(raw.data);
}

// Ex.: metatrip-backup-2026-12-01.json (data local, não UTC)
export function backupFileName(clock: Clock): string {
  return `metatrip-backup-${todayIso(clock)}.json`;
}

// Ex.: metatrip-planilha-2026-12-01.xlsx
export function spreadsheetFileName(clock: Clock): string {
  return `metatrip-planilha-${todayIso(clock)}.xlsx`;
}

// Depois de quantos dias sem backup o Resumo lembra de exportar
export const BACKUP_REMINDER_DAYS = 30;

// Dias desde o último backup. Quem nunca exportou conta a partir do lançamento mais antigo;
// sem backup e sem lançamentos, não há o que proteger ainda (undefined).
export function daysWithoutBackup(data: AppData, today: IsoDate): number | undefined {
  const since =
    data.settings.lastBackupAt ??
    data.transactions.reduce<IsoDate | undefined>(
      (oldest, transaction) => (!oldest || transaction.date < oldest ? transaction.date : oldest),
      undefined,
    );
  return since === undefined ? undefined : Math.max(0, daysBetween(since, today));
}

export function backupOverdue(data: AppData, today: IsoDate): boolean {
  const days = daysWithoutBackup(data, today);
  return days !== undefined && days > BACKUP_REMINDER_DAYS;
}
