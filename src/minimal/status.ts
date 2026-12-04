// minimal — stav dokladu jako text s fakty. Jediné místo, kde se stav počítá.
import dayjs, { type Dayjs } from 'dayjs';
import { days, toDay, type DateValue } from './format';

/** Uložený stav dokladu (v databázi). */
export type DocumentState = 'draft' | 'sent' | 'paid' | 'cancelled';

/** Zobrazený stav: šest stavů. Nový přidej jen tehdy, když mění, co uživatel s dokladem udělá. */
export type StatusKind = 'draft' | 'sent' | 'due' | 'overdue' | 'paid' | 'cancelled';

export interface Status { kind: StatusKind; text: string }

/** Od kolika dní před splatností je stav „Splatnost za N dní“. */
export const DUE_SOON_DAYS = 7;

/**
 * Koncept → „Koncept“, storno → „Stornováno“, zaplaceno → „Zaplaceno“.
 * Odeslaný doklad podle splatnosti: „Po splatnosti 6 dní“, „Splatnost dnes“,
 * „Splatnost za 4 dny“ (do 7 dní), jinak „Odesláno“.
 */
export function documentStatus(
  doc: { state: DocumentState; dueDate?: DateValue },
  today: Dayjs = dayjs(),
): Status {
  switch (doc.state) {
    case 'draft': return { kind: 'draft', text: 'Koncept' };
    case 'cancelled': return { kind: 'cancelled', text: 'Stornováno' };
    case 'paid': return { kind: 'paid', text: 'Zaplaceno' };
  }
  const due = toDay(doc.dueDate);
  if (!due) return { kind: 'sent', text: 'Odesláno' };
  const diff = due.startOf('day').diff(today.startOf('day'), 'day');
  if (diff < 0) return { kind: 'overdue', text: `Po splatnosti ${days(-diff)}` };
  if (diff === 0) return { kind: 'due', text: 'Splatnost dnes' };
  if (diff <= DUE_SOON_DAYS) return { kind: 'due', text: `Splatnost za ${days(diff)}` };
  return { kind: 'sent', text: 'Odesláno' };
}
