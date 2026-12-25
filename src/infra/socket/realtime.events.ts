export type RealtimeEventName =
  | 'approval.requested'
  | 'approval.approved'
  | 'approval.declined'
  | 'service_request.created'
  | 'service_request.assigned'
  | 'service_request.status_changed'
  | 'invoice.issued'
  | 'payment.succeeded'
  | 'notification.created';

export interface RealtimeEvent<T = unknown> {
  name: RealtimeEventName;
  payload: T;
  occurredAt: string;
}
