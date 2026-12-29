import { z } from 'zod';
import { getDaysUntilDue } from './date';

export const VEHICLE_TYPES = [
  'MOTORBIKE',
  'SCOOTER',
  'CAR',
  'SEDAN',
  'HATCHBACK',
  'SUV',
  'PICKUP',
  'OTHER',
] as const;

export type VehicleType = (typeof VEHICLE_TYPES)[number];

export const VEHICLE_TYPE_OPTIONS: Array<{ value: VehicleType; label: string }> = [
  { value: 'MOTORBIKE', label: 'Motorbike' },
  { value: 'SCOOTER', label: 'Scooter' },
  { value: 'CAR', label: 'Car' },
  { value: 'SEDAN', label: 'Sedan' },
  { value: 'HATCHBACK', label: 'Hatchback' },
  { value: 'SUV', label: 'SUV' },
  { value: 'PICKUP', label: 'Pickup' },
  { value: 'OTHER', label: 'Other' },
];

export function vehicleTypeLabel(type: string | null | undefined): string {
  if (!type) return '—';
  const match = VEHICLE_TYPE_OPTIONS.find((option) => option.value === type);
  if (match) return match.label;
  return type.charAt(0) + type.slice(1).toLowerCase();
}

export type VehicleDueTone = 'danger' | 'warning' | 'neutral';

export interface VehicleServiceDueInfo {
  label: string;
  tone: VehicleDueTone;
}

/**
 * Derives a next-service-due indicator from `nextServiceDueAt`.
 * There is no per-vehicle service status in the API, so admin tables show this derived label.
 */
export function getVehicleServiceDueInfo(
  nextServiceDueAt: Date | string | null | undefined,
  now: Date = new Date()
): VehicleServiceDueInfo | null {
  const days = getDaysUntilDue(nextServiceDueAt, now);
  if (days === null) return null;
  if (days < 0) {
    const overdue = Math.abs(days);
    return { label: `Overdue by ${overdue} ${overdue === 1 ? 'Day' : 'Days'}`, tone: 'danger' };
  }
  if (days === 0) return { label: 'Service Due Today', tone: 'danger' };
  if (days <= 14) {
    return { label: `Due in ${days} ${days === 1 ? 'Day' : 'Days'}`, tone: 'warning' };
  }
  return { label: `Due in ${days} Days`, tone: 'neutral' };
}

/** Placeholder kept so zod imports remain available if schemas are extended here. */
export const _vehicleTypeSchema = z.enum(VEHICLE_TYPES);
