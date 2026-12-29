import { describe, expect, it } from 'vitest';
import {
  countUnread,
  notificationTypeLabel,
  type NotificationItem,
} from '@/features/notifications/schemas/notification';

function item(overrides: Partial<NotificationItem> = {}): NotificationItem {
  return {
    id: 'n-1',
    userId: 'u-1',
    type: 'service_request.assigned',
    title: 'New assigned task',
    body: 'Service request SRQ-0001 was assigned to you.',
    createdAt: '2026-01-01T00:00:00.000Z',
    readAt: null,
    ...overrides,
  };
}

describe('countUnread', () => {
  it('counts only notifications without readAt', () => {
    expect(countUnread([])).toBe(0);
    expect(
      countUnread([
        item({ id: 'a', readAt: null }),
        item({ id: 'b', readAt: '2026-01-02T00:00:00.000Z' }),
        item({ id: 'c' }),
      ])
    ).toBe(2);
  });
});

describe('notificationTypeLabel', () => {
  it('maps known backend notification types', () => {
    expect(notificationTypeLabel('invoice.issued')).toBe('Invoice');
    expect(notificationTypeLabel('payment.succeeded')).toBe('Payment');
    expect(notificationTypeLabel('service_request.assigned')).toBe('Assignment');
  });

  it('falls back to a humanised version of unknown types', () => {
    expect(notificationTypeLabel('stock.low')).toBe('Stock low');
    expect(notificationTypeLabel('')).toBe('Notification');
  });
});
