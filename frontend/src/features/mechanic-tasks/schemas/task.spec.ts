import { describe, expect, it } from 'vitest';
import {
  allowedMechanicTransitions,
  formatMechanicTaskDisplayStatus,
} from '@/features/mechanic-tasks/schemas/task';

describe('allowedMechanicTransitions', () => {
  it('allows starting an APPROVED (Pending) task', () => {
    expect(allowedMechanicTransitions('APPROVED')).toEqual([
      { target: 'IN_PROGRESS', actionLabel: 'Start Task', resultLabel: 'In Progress' },
    ]);
  });

  it('allows completing an IN_PROGRESS task', () => {
    expect(allowedMechanicTransitions('IN_PROGRESS')).toEqual([
      { target: 'COMPLETED', actionLabel: 'Mark as Completed', resultLabel: 'Completed' },
    ]);
  });

  it('returns no transitions for terminal or unassigned statuses', () => {
    expect(allowedMechanicTransitions('COMPLETED')).toEqual([]);
    expect(allowedMechanicTransitions('CANCELLED')).toEqual([]);
    expect(allowedMechanicTransitions('PENDING')).toEqual([]);
    expect(allowedMechanicTransitions('UNKNOWN')).toEqual([]);
  });
});

describe('formatMechanicTaskDisplayStatus', () => {
  it('formats raw enum values and keeps the mechanic Pending label', () => {
    expect(formatMechanicTaskDisplayStatus('IN_PROGRESS')).toBe('In Progress');
    expect(formatMechanicTaskDisplayStatus('COMPLETED')).toBe('Completed');
    expect(formatMechanicTaskDisplayStatus('Pending')).toBe('Pending');
  });
});
