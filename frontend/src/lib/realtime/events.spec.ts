import { describe, expect, it } from 'vitest';
import {
  REALTIME_EVENT_NAMES,
  extractRealtimePayload,
  getRealtimeToast,
  invalidationKeysFor,
} from '@/lib/realtime/events';

describe('realtime invalidation map', () => {
  it('defines keys for every backend event name', () => {
    for (const name of REALTIME_EVENT_NAMES) {
      expect(invalidationKeysFor(name).length).toBeGreaterThan(0);
    }
  });

  it('invalidates approvals, dashboard and mechanics when an applicant is approved', () => {
    const keys = invalidationKeysFor('approval.approved').map((key) => key.join('/'));
    expect(keys).toEqual(expect.arrayContaining(['approvals', 'dashboard', 'mechanics']));
  });

  it('invalidates tasks and requests when a request is assigned', () => {
    const keys = invalidationKeysFor('service_request.assigned').map((key) => key.join('/'));
    expect(keys).toEqual(
      expect.arrayContaining([
        'service-requests',
        'mechanic-tasks',
        'dashboard',
        'mechanics/availability',
      ])
    );
  });

  it('invalidates invoices, payments and notifications for payment events', () => {
    const keys = invalidationKeysFor('payment.succeeded').map((key) => key.join('/'));
    expect(keys).toEqual(
      expect.arrayContaining(['invoices', 'payments', 'dashboard', 'notifications'])
    );
  });

  it('invalidates notification list and unread count for notification.created', () => {
    expect(invalidationKeysFor('notification.created').map((key) => key.join('/'))).toEqual([
      'notifications',
      'notifications/unread-count',
    ]);
  });
});

describe('extractRealtimePayload', () => {
  it('returns the payload from a valid envelope', () => {
    expect(
      extractRealtimePayload<{ serviceRequestId: string }>({
        name: 'service_request.created',
        payload: { serviceRequestId: 'sr-1' },
        occurredAt: '2026-01-01T00:00:00.000Z',
      })
    ).toEqual({ serviceRequestId: 'sr-1' });
  });

  it('returns null for malformed envelopes', () => {
    expect(extractRealtimePayload(null)).toBeNull();
    expect(extractRealtimePayload('nope')).toBeNull();
    expect(extractRealtimePayload({ payload: { id: '1' } })).toBeNull();
    expect(extractRealtimePayload({ name: 'invoice.issued', payload: null })).toBeNull();
  });
});

describe('getRealtimeToast', () => {
  it('announces new applications to admins only, including the applicant name', () => {
    expect(getRealtimeToast('approval.requested', { fullName: 'Sita Rai' }, 'ADMIN')).toEqual({
      title: 'New mechanic application',
      description: 'Sita Rai applied to join as a mechanic.',
    });
    expect(getRealtimeToast('approval.requested', { fullName: 'Sita Rai' }, 'CUSTOMER')).toBeNull();
  });

  it('announces assignments to mechanics only', () => {
    expect(getRealtimeToast('service_request.assigned', {}, 'MECHANIC')).not.toBeNull();
    expect(getRealtimeToast('service_request.assigned', {}, 'ADMIN')).toBeNull();
  });

  it('announces invoice and payment events to customers only', () => {
    expect(getRealtimeToast('invoice.issued', {}, 'CUSTOMER')).not.toBeNull();
    expect(getRealtimeToast('payment.succeeded', {}, 'CUSTOMER')).not.toBeNull();
    expect(getRealtimeToast('payment.succeeded', {}, 'ADMIN')).toBeNull();
  });

  it('does not toast notification.created or passive events', () => {
    expect(getRealtimeToast('notification.created', { title: 'Hi' }, 'CUSTOMER')).toBeNull();
    expect(getRealtimeToast('service_request.created', {}, 'ADMIN')).toBeNull();
    expect(getRealtimeToast('service_request.status_changed', {}, 'CUSTOMER')).toBeNull();
  });
});
