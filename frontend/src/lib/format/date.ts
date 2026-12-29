import NepaliDate from 'nepali-date-converter';

/**
 * Formats an AD date (ISO string or Date) as a Bikram Sambat display string.
 * Uses the same `nepali-date-converter` library family as the backend DateService.
 */
export function formatBs(date: Date | string, format = 'D MMMM YYYY'): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return '';
  try {
    return new NepaliDate(d).format(format);
  } catch {
    return '';
  }
}

/** Returns the BS calendar date as `YYYY-MM-DD`. */
export function formatBsIso(date: Date | string): string {
  return formatBs(date, 'YYYY-MM-DD');
}

/** Formats a BS ISO date already returned by the API (`*Bs` fields, e.g. `2081-03-28`). */
export function formatBsFromIso(bs: string | null | undefined, format = 'D MMMM YYYY'): string {
  if (!bs) return '';
  try {
    return new NepaliDate(bs).format(format);
  } catch {
    return '';
  }
}

/** Formats an AD date for secondary display (e.g. invoices show BS + AD). */
export function formatAd(date: Date | string | null | undefined): string {
  if (!date) return '';
  const d = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

export type DueTone = 'warning' | 'danger' | 'neutral';

export interface InvoiceDueInfo {
  label: string;
  tone: DueTone;
}

function startOfDay(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}

/** Whole calendar days between today and a due date (negative when overdue). */
export function getDaysUntilDue(
  dueDate: Date | string | null | undefined,
  now: Date = new Date()
): number | null {
  if (!dueDate) return null;
  const due = typeof dueDate === 'string' ? new Date(dueDate) : dueDate;
  if (Number.isNaN(due.getTime())) return null;
  const diffMs = startOfDay(due).getTime() - startOfDay(now).getTime();
  return Math.round(diffMs / 86_400_000);
}

/** BS month + day, e.g. `Ashadh 26`. */
export function formatBsMonthDay(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return '';
  try {
    return new NepaliDate(d).format('MMMM D');
  } catch {
    return '';
  }
}

/** Whole calendar days elapsed since a past date (0 = today). */
export function getDaysSince(date: Date | string, now: Date = new Date()): number | null {
  const value = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(value.getTime())) return null;
  const diffMs = startOfDay(now).getTime() - startOfDay(value).getTime();
  return Math.max(0, Math.round(diffMs / 86_400_000));
}

/** Human relative day label used by approval cards, e.g. `today`, `yesterday`, `3 days ago`. */
export function getRelativeDayLabel(date: Date | string, now: Date = new Date()): string {
  const days = getDaysSince(date, now);
  if (days === null) return '';
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

/** Approval card metadata line: `Applied 2 days ago (Ashadh 26)`. */
export function formatAppliedDate(date: Date | string, now: Date = new Date()): string {
  const relative = getRelativeDayLabel(date, now);
  const bs = formatBsMonthDay(date);
  if (!relative) return '';
  return bs ? `Applied ${relative} (${bs})` : `Applied ${relative}`;
}

/** Derives the customer-facing due label shown on unpaid invoice rows. */
export function getInvoiceDueInfo(
  dueDate: Date | string | null | undefined,
  now: Date = new Date()
): InvoiceDueInfo | null {
  const days = getDaysUntilDue(dueDate, now);
  if (days === null) return null;
  if (days < 0) {
    const overdue = Math.abs(days);
    return { label: `Overdue by ${overdue} ${overdue === 1 ? 'Day' : 'Days'}`, tone: 'danger' };
  }
  if (days === 0) return { label: 'Due Today', tone: 'warning' };
  return { label: `Due in ${days} ${days === 1 ? 'Day' : 'Days'}`, tone: 'warning' };
}
