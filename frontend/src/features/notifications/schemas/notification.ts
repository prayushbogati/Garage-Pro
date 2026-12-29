export interface NotificationItem {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  data?: Record<string, unknown> | null;
  readAt?: string | null;
  createdAt: string;
}

export interface NotificationListMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface NotificationListResponse {
  data: NotificationItem[];
  meta: NotificationListMeta;
}

export const NOTIFICATIONS_PAGE_SIZE = 10;
export const NOTIFICATIONS_MAX_LIMIT = 100;
export const UNREAD_SCAN_LIMIT = 100;

const TYPE_LABELS: Record<string, string> = {
  'approval.requested': 'Approval',
  'approval.approved': 'Account',
  'approval.declined': 'Account',
  'service_request.created': 'Service Request',
  'service_request.assigned': 'Assignment',
  'service_request.status_changed': 'Service Request',
  'invoice.issued': 'Invoice',
  'payment.succeeded': 'Payment',
};

export function countUnread(items: NotificationItem[]): number {
  return items.filter((item) => !item.readAt).length;
}

export function notificationTypeLabel(type: string): string {
  if (TYPE_LABELS[type]) return TYPE_LABELS[type];
  const words = type.replace(/[._-]+/g, ' ').trim();
  if (!words) return 'Notification';
  return words.charAt(0).toUpperCase() + words.slice(1);
}
