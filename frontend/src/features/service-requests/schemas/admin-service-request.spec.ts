import { describe, expect, it } from 'vitest';
import {
  adminServiceRequestTone,
  allowedAdminTransitions,
  formatServiceRequestDisplayStatus,
} from '@/features/service-requests/schemas/admin-service-request';
import { getPaymentStatusDisplay } from '@/features/payments/schemas/payment';

describe('allowedAdminTransitions', () => {
  it('allows approve or cancel on PENDING requests', () => {
    expect(allowedAdminTransitions('PENDING', false).map((option) => option.target)).toEqual([
      'APPROVED',
      'CANCELLED',
    ]);
  });

  it('only allows start when a mechanic is assigned', () => {
    expect(allowedAdminTransitions('APPROVED', false).map((option) => option.target)).toEqual([
      'CANCELLED',
    ]);
    expect(allowedAdminTransitions('APPROVED', true).map((option) => option.target)).toEqual([
      'IN_PROGRESS',
      'CANCELLED',
    ]);
  });

  it('allows complete or cancel while IN_PROGRESS', () => {
    expect(allowedAdminTransitions('IN_PROGRESS', true).map((option) => option.target)).toEqual([
      'COMPLETED',
      'CANCELLED',
    ]);
  });

  it('returns no transitions for terminal statuses', () => {
    expect(allowedAdminTransitions('COMPLETED', true)).toEqual([]);
    expect(allowedAdminTransitions('CANCELLED', true)).toEqual([]);
  });
});

describe('admin service request display helpers', () => {
  it('preserves API-only display labels like Unassigned', () => {
    expect(formatServiceRequestDisplayStatus('Unassigned')).toBe('Unassigned');
    expect(formatServiceRequestDisplayStatus('IN_PROGRESS')).toBe('In Progress');
  });

  it('maps tones consistently', () => {
    expect(adminServiceRequestTone('APPROVED', 'Unassigned')).toBe('warning');
    expect(adminServiceRequestTone('COMPLETED', 'COMPLETED')).toBe('success');
    expect(adminServiceRequestTone('CANCELLED', 'CANCELLED')).toBe('danger');
  });
});

describe('getPaymentStatusDisplay', () => {
  it('maps invoice statuses to admin payment labels', () => {
    expect(getPaymentStatusDisplay('PAID')).toEqual({ label: 'Paid', tone: 'success' });
    expect(getPaymentStatusDisplay('ISSUED')).toEqual({ label: 'Unpaid', tone: 'warning' });
    expect(getPaymentStatusDisplay('DISPUTED')).toEqual({ label: 'Disputed', tone: 'danger' });
    expect(getPaymentStatusDisplay('DRAFT')).toEqual({ label: 'Not Requested', tone: 'neutral' });
  });
});
