import type { ServiceRequestStatus } from './service-request';

export interface MechanicAvailability {
  id: string;
  code: string;
  name: string;
  bay: string | null;
  specialization: string | null;
  currentJobs: number;
  maxConcurrentJobs: number;
  isOnDuty: boolean;
  status: 'AVAILABLE' | 'BUSY' | 'OFF_DUTY' | string;
}

export interface MechanicAvailabilityResponse {
  data: MechanicAvailability[];
}

export type AdminServiceRequestTarget = 'APPROVED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export interface AdminTransitionOption {
  target: AdminServiceRequestTarget;
  label: string;
}

/**
 * Mirrors the backend `canTransition('ADMIN', ...)` rules plus the extra
 * requirement that a mechanic must be assigned before a request can start.
 */
export function allowedAdminTransitions(
  status: ServiceRequestStatus,
  hasMechanic: boolean
): AdminTransitionOption[] {
  switch (status) {
    case 'PENDING':
      return [
        { target: 'APPROVED', label: 'Approve' },
        { target: 'CANCELLED', label: 'Cancel Request' },
      ];
    case 'APPROVED':
      return [
        ...(hasMechanic ? [{ target: 'IN_PROGRESS' as const, label: 'Start Task' }] : []),
        { target: 'CANCELLED', label: 'Cancel Request' },
      ];
    case 'IN_PROGRESS':
      return [
        { target: 'COMPLETED', label: 'Mark as Completed' },
        { target: 'CANCELLED', label: 'Cancel Request' },
      ];
    default:
      return [];
  }
}

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pending',
  APPROVED: 'Approved',
  IN_PROGRESS: 'In Progress',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

/** Formats raw enum display statuses while preserving API-only labels like "Unassigned". */
export function formatServiceRequestDisplayStatus(displayStatus: string): string {
  return STATUS_LABELS[displayStatus] ?? displayStatus;
}

export type AdminServiceRequestTone = 'warning' | 'info' | 'success' | 'danger';

export function adminServiceRequestTone(
  status: ServiceRequestStatus,
  displayStatus: string
): AdminServiceRequestTone {
  if (displayStatus === 'Unassigned') return 'warning';
  if (status === 'PENDING') return 'warning';
  if (status === 'COMPLETED') return 'success';
  if (status === 'CANCELLED') return 'danger';
  return 'info';
}

export interface UpdateServiceRequestStatusInput {
  status: AdminServiceRequestTarget;
  cancelReason?: string;
  mechanicNotes?: string;
}

export interface CancelServiceRequestInput {
  cancelReason: string;
}
