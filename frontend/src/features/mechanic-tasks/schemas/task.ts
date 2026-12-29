export const MECHANIC_TASK_PAGE_SIZE = 6;

/** Status targets a mechanic can set through `PATCH /service-requests/:id/status`. */
export type MechanicTaskActionTarget = 'IN_PROGRESS' | 'COMPLETED';

export interface MechanicTaskVehicle {
  id: string;
  code: string;
  name: string;
  plateNumber: string;
}

export interface MechanicTask {
  id: string;
  code: string;
  status: string;
  displayStatus: string;
  title: string;
  issueDescription: string | null;
  requestedAt: string;
  completedAt: string | null;
  vehicle: MechanicTaskVehicle | null;
  customer: { id: string; code: string; name: string } | null;
}

export interface MechanicTaskListResponse {
  data: MechanicTask[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface UpdateTaskStatusInput {
  status: MechanicTaskActionTarget;
  mechanicNotes?: string;
}

export interface MechanicTransitionOption {
  target: MechanicTaskActionTarget;
  /** Menu action label. */
  actionLabel: string;
  /** Resulting status label shown in the status column. */
  resultLabel: string;
}

const TRANSITIONS_BY_STATUS: Record<string, MechanicTransitionOption[]> = {
  // Backend maps APPROVED → mechanic displayStatus "Pending".
  APPROVED: [{ target: 'IN_PROGRESS', actionLabel: 'Start Task', resultLabel: 'In Progress' }],
  IN_PROGRESS: [
    { target: 'COMPLETED', actionLabel: 'Mark as Completed', resultLabel: 'Completed' },
  ],
};

/**
 * Mirrors `canTransition('MECHANIC', from, to)` from the backend state machine:
 * APPROVED → IN_PROGRESS and IN_PROGRESS → COMPLETED only.
 */
/**
 * Backend returns the raw enum for most statuses and only overrides APPROVED to
 * "Pending" for mechanics. Format the raw enums for display while preserving that label.
 */
const DISPLAY_STATUS_LABELS: Record<string, string> = {
  IN_PROGRESS: 'In Progress',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export function formatMechanicTaskDisplayStatus(displayStatus: string): string {
  return DISPLAY_STATUS_LABELS[displayStatus] ?? displayStatus;
}

export function allowedMechanicTransitions(status: string): MechanicTransitionOption[] {
  return TRANSITIONS_BY_STATUS[status] ?? [];
}
