import { describe, it, expect } from 'vitest';
import { formatMoney, formatMoneyPlain } from '@/lib/format/money';
import {
  formatAd,
  formatAppliedDate,
  formatBs,
  formatBsIso,
  getDaysUntilDue,
  getInvoiceDueInfo,
  getRelativeDayLabel,
} from '@/lib/format/date';
import { getVehicleServiceDueInfo } from '@/lib/format/vehicle';
import {
  normalisePhone,
  isValidNepaliMobile,
  isValidNepaliLandline,
  isValidNepaliPhoneInput,
  toApiNepaliPhone,
  toLocalPhoneInput,
} from '@/lib/format/phone';

describe('formatMoney', () => {
  it('formats a NPR amount with Rs. prefix', () => {
    expect(formatMoney('4850.00')).toBe('Rs. 4,850');
  });

  it('keeps decimals when non-zero', () => {
    expect(formatMoney('4850.50')).toBe('Rs. 4,850.50');
  });

  it('handles zero', () => {
    expect(formatMoney('0')).toBe('Rs. 0');
  });

  it('strips prefix in plain variant', () => {
    expect(formatMoneyPlain('4850.00')).toBe('4,850');
  });
});

describe('formatBs', () => {
  it('formats an AD date as a BS display date', () => {
    const result = formatBs(new Date('2024-06-15T10:30:00Z'));
    expect(result).toContain('2081');
  });

  it('returns empty string for invalid date', () => {
    expect(formatBs('invalid')).toBe('');
  });

  it('formatBsIso returns BS ISO date string', () => {
    expect(formatBsIso(new Date('2024-06-15T10:30:00Z'))).toBe('2081-03-01');
  });
});

describe('formatAd', () => {
  it('formats an AD date as day month year', () => {
    // Noon UTC keeps the calendar date stable across server time zones.
    expect(formatAd('2024-07-12T12:00:00Z')).toBe('12 July 2024');
  });

  it('returns empty string for missing or invalid dates', () => {
    expect(formatAd(null)).toBe('');
    expect(formatAd('invalid')).toBe('');
  });
});

describe('getDaysUntilDue / getInvoiceDueInfo', () => {
  const now = new Date('2026-12-28T12:00:00Z');

  it('returns null without a due date', () => {
    expect(getDaysUntilDue(null, now)).toBeNull();
    expect(getInvoiceDueInfo(null, now)).toBeNull();
  });

  it('labels an unpaid invoice due in the future', () => {
    expect(getDaysUntilDue('2027-01-01T12:00:00Z', now)).toBe(4);
    expect(getInvoiceDueInfo('2027-01-01T12:00:00Z', now)).toEqual({
      label: 'Due in 4 Days',
      tone: 'warning',
    });
  });

  it('uses the singular for one day and handles today', () => {
    expect(getInvoiceDueInfo('2026-12-29T12:00:00Z', now)?.label).toBe('Due in 1 Day');
    expect(getInvoiceDueInfo('2026-12-28T12:00:00Z', now)).toEqual({
      label: 'Due Today',
      tone: 'warning',
    });
  });

  it('labels overdue invoices with the overdue day count', () => {
    expect(getInvoiceDueInfo('2026-12-26T12:00:00Z', now)).toEqual({
      label: 'Overdue by 2 Days',
      tone: 'danger',
    });
    expect(getInvoiceDueInfo('2026-12-27T12:00:00Z', now)?.label).toBe('Overdue by 1 Day');
  });
});

describe('normalisePhone', () => {
  it('normalises a 10-digit Nepali mobile to E.164', () => {
    expect(normalisePhone('9812345678')).toBe('+9779812345678');
  });

  it('keeps an already E.164 number unchanged', () => {
    expect(normalisePhone('+9779812345678')).toBe('+9779812345678');
  });

  it('normalises a landline format', () => {
    expect(normalisePhone('01-1234567')).toBe('01-1234567');
  });
});

describe('isValidNepaliMobile', () => {
  it('accepts valid E.164 Nepali mobile', () => {
    expect(isValidNepaliMobile('+9779812345678')).toBe(true);
  });

  it('rejects invalid prefix', () => {
    expect(isValidNepaliMobile('+9778812345678')).toBe(false);
  });
});

describe('isValidNepaliLandline', () => {
  it('accepts valid Kathmandu landline', () => {
    expect(isValidNepaliLandline('01-1234567')).toBe(true);
  });

  it('rejects invalid format', () => {
    expect(isValidNepaliLandline('9812345678')).toBe(false);
  });
});

describe('applied-date formatting', () => {
  const now = new Date('2026-12-29T12:00:00Z');

  it('labels today, yesterday and N days ago', () => {
    expect(getRelativeDayLabel('2026-12-29T08:00:00Z', now)).toBe('today');
    expect(getRelativeDayLabel('2026-12-28T08:00:00Z', now)).toBe('yesterday');
    expect(getRelativeDayLabel('2026-12-26T08:00:00Z', now)).toBe('3 days ago');
  });

  it('includes the BS month and day in parentheses', () => {
    expect(formatAppliedDate('2026-12-29T08:00:00Z', now)).toContain('Applied today (');
  });

  it('returns empty string for invalid dates', () => {
    expect(formatAppliedDate('invalid', now)).toBe('');
  });
});

describe('getVehicleServiceDueInfo', () => {
  const now = new Date('2026-12-29T12:00:00Z');

  it('returns null when no due date is set', () => {
    expect(getVehicleServiceDueInfo(null, now)).toBeNull();
  });

  it('flags overdue and due-today vehicles as danger', () => {
    expect(getVehicleServiceDueInfo('2026-12-27T12:00:00Z', now)).toEqual({
      label: 'Overdue by 2 Days',
      tone: 'danger',
    });
    expect(getVehicleServiceDueInfo('2026-12-29T12:00:00Z', now)).toEqual({
      label: 'Service Due Today',
      tone: 'danger',
    });
  });

  it('flags soon-due vehicles as warning and later dates as neutral', () => {
    expect(getVehicleServiceDueInfo('2027-01-05T12:00:00Z', now)).toEqual({
      label: 'Due in 7 Days',
      tone: 'warning',
    });
    expect(getVehicleServiceDueInfo('2027-02-15T12:00:00Z', now)).toEqual({
      label: 'Due in 48 Days',
      tone: 'neutral',
    });
  });
});

describe('admin phone input helpers', () => {
  it('converts E.164 to local and back', () => {
    expect(toLocalPhoneInput('+9779812345678')).toBe('9812345678');
    expect(toApiNepaliPhone('9812345678')).toBe('+9779812345678');
  });

  it('keeps landlines as-is', () => {
    expect(toLocalPhoneInput('01-4482910')).toBe('01-4482910');
    expect(toApiNepaliPhone('01-4482910')).toBe('01-4482910');
  });

  it('validates mobile and landline input values', () => {
    expect(isValidNepaliPhoneInput('9812345678')).toBe(true);
    expect(isValidNepaliPhoneInput('01-4482910')).toBe(true);
    expect(isValidNepaliPhoneInput('12345')).toBe(false);
    expect(isValidNepaliPhoneInput('8812345678')).toBe(false);
  });
});
