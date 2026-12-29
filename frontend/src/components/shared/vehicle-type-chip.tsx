import * as React from 'react';
import { vehicleTypeLabel } from '@/lib/format/vehicle';

export interface VehicleTypeChipProps {
  type?: string | null;
  className?: string;
}

/** Light-blue vehicle type chip used in the customer tables. */
export function VehicleTypeChip({ type, className }: VehicleTypeChipProps) {
  if (!type) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-md bg-info-soft px-2.5 py-1 text-[11px] font-medium leading-none text-info-soft-foreground ${className ?? ''}`}
    >
      {vehicleTypeLabel(type)}
    </span>
  );
}
