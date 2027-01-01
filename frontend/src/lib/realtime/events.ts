/**
 * Socket.IO realtime event names emitted by the NestJS `RealtimeGateway`
 * (`src/infra/socket/realtime.events.ts` in the backend).
 *
 * Each event is delivered as `{ name, payload, occurredAt }` under the event name itself.
 * Realtime handlers only invalidate TanStack Query caches; they never write cache data.
 */
export const REALTIME_EVENT_NAMES = [
  'approval.requested',
  'approval.approved',
  'approval.declined',
  'service_request.created',
  'service_request.assigned',
  'service_request.status_changed',
  'invoice.issued',
  'payment.succeeded',
  'notification.created',
] as const;

export type RealtimeEventName = (typeof REALTIME_EVENT_NAMES)[number];

export interface RealtimeEvent<T = unknown> {
  name: RealtimeEventName;
  payload: T;
  occurredAt: string;
}

export interface ApprovalRequestedPayload {
  userId?: string;
  code?: string;
  fullName?: string;
  email?: string;
  phone?: string | null;
}

export interface ServiceRequestAssignedPayload {
  serviceRequestId?: string;
  mechanicId?: string | null;
}

export interface InvoiceIssuedPayload {
  invoiceId?: string;
  customerId?: string;
}

export interface PaymentSucceededPayload {
  paymentId?: string;
  invoiceId?: string;
  amount?: string;
}

export interface NotificationCreatedPayload {
  id?: string;
  type?: string;
  title?: string;
  body?: string;
  readAt?: string | null;
}

export type RealtimeRole = 'CUSTOMER' | 'MECHANIC' | 'ADMIN';

/**
 * Query key prefixes invalidated for each event. These match the central key factories
 * in `src/features/<domain>/api/queries.ts` and `use-current-user.ts`.
 */
const INVALIDATION_MAP: Record<RealtimeEventName, readonly (readonly string[])[]> = {
  'approval.requested': [['approvals'], ['dashboard']],
  'approval.approved': [['approvals'], ['dashboard'], ['mechanics']],
  'approval.declined': [['approvals'], ['dashboard'], ['mechanics']],
  'service_request.created': [['service-requests'], ['dashboard'], ['mechanics', 'availability']],
  'service_request.assigned': [
    ['service-requests'],
    ['mechanic-tasks'],
    ['dashboard'],
    ['mechanics', 'availability'],
  ],
  'service_request.status_changed': [
    ['service-requests'],
    ['mechanic-tasks'],
    ['dashboard'],
    ['mechanics', 'availability'],
    ['service-history'],
    ['invoices'],
    ['payments'],
  ],
  'invoice.issued': [['invoices'], ['payments'], ['dashboard'], ['notifications']],
  'payment.succeeded': [['invoices'], ['payments'], ['dashboard'], ['notifications']],
  'notification.created': [['notifications'], ['notifications', 'unread-count']],
};

export function invalidationKeysFor(eventName: RealtimeEventName): readonly (readonly string[])[] {
  return INVALIDATION_MAP[eventName] ?? [];
}

/** Extracts the typed payload from the socket envelope, or null when malformed. */
export function extractRealtimePayload<T>(raw: unknown): T | null {
  if (!raw || typeof raw !== 'object') return null;
  const envelope = raw as { name?: unknown; payload?: unknown };
  if (typeof envelope.name !== 'string') return null;
  if (!envelope.payload || typeof envelope.payload !== 'object') return null;
  return envelope.payload as T;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object';
}

export interface RealtimeToast {
  title: string;
  description: string;
}

/**
 * User-facing toast for events that should announce themselves. `notification.created`
 * is excluded because the bell already reflects it and other events toast separately.
 */
export function getRealtimeToast(
  eventName: RealtimeEventName,
  payload: unknown,
  role: RealtimeRole
): RealtimeToast | null {
  switch (eventName) {
    case 'approval.requested': {
      if (role !== 'ADMIN') return null;
      const data = isRecord(payload) ? (payload as ApprovalRequestedPayload) : null;
      const name = typeof data?.fullName === 'string' ? data.fullName.trim() : '';
      return {
        title: 'New mechanic application',
        description: name
          ? `${name} applied to join as a mechanic.`
          : 'A new mechanic application is waiting for review.',
      };
    }
    case 'service_request.assigned': {
      if (role !== 'MECHANIC') return null;
      return {
        title: 'New task assigned',
        description: 'A service request has been assigned to you.',
      };
    }
    case 'invoice.issued': {
      if (role !== 'CUSTOMER') return null;
      return {
        title: 'Invoice issued',
        description: 'An invoice is ready for payment in your account.',
      };
    }
    case 'payment.succeeded': {
      if (role !== 'CUSTOMER') return null;
      return {
        title: 'Payment recorded',
        description: 'A payment has been recorded on your invoice.',
      };
    }
    default:
      return null;
  }
}
