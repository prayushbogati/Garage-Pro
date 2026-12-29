'use client';

import * as React from 'react';
import { Bike, Car } from 'lucide-react';
import { DataTable, type DataTableProps } from '@/components/shared/data-table';
import { StatusBadge } from '@/components/shared/status-badge';
import { BsDate } from '@/components/shared/bs-date';
import { VehicleTypeChip } from '@/components/shared/vehicle-type-chip';

export interface ServiceRequestTableVehicle {
  id: string;
  code: string;
  name: string;
  type?: string | null;
}

export interface ServiceRequestTableRow {
  id: string;
  code: string;
  title: string;
  status: string;
  displayStatus: string;
  requestedAt: string;
  completedAt: string | null;
  vehicle: ServiceRequestTableVehicle | null;
  mechanic: { name: string } | null;
}

export interface ServiceRequestTableProps {
  rows: ServiceRequestTableRow[];
  loading?: boolean;
  /** Dashboard design 03 includes the signed-in user's code column. */
  showUserId?: boolean;
  userCode?: string;
  footer?: React.ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
}

function isTwoWheeler(type?: string | null): boolean {
  return type === 'MOTORBIKE' || type === 'SCOOTER';
}

export function ServiceRequestTable({
  rows,
  loading,
  showUserId = false,
  userCode,
  footer,
  emptyTitle,
  emptyDescription,
  emptyAction,
}: ServiceRequestTableProps) {
  const columns: DataTableProps<ServiceRequestTableRow>['columns'] = [];

  if (showUserId) {
    columns.push({
      key: 'userId',
      header: 'User ID',
      render: () => (
        <span className="inline-flex items-center whitespace-nowrap rounded-md bg-teal-soft px-2.5 py-1 font-mono text-[11px] font-semibold leading-none text-teal">
          {userCode || '—'}
        </span>
      ),
    });
  }

  columns.push(
    {
      key: 'vehicleId',
      header: 'Vehicle ID',
      render: (_value: unknown, row: ServiceRequestTableRow) => {
        if (!row.vehicle) return <span className="text-muted-foreground">—</span>;
        const VehicleIcon = isTwoWheeler(row.vehicle.type) ? Bike : Car;
        return (
          <span className="inline-flex items-center gap-2 whitespace-nowrap">
            <VehicleIcon
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-foreground/70"
              strokeWidth={1.75}
            />
            <span className="font-mono text-[13px] font-semibold text-foreground">
              {row.vehicle.code}
            </span>
          </span>
        );
      },
    },
    {
      key: 'vehicleType',
      header: 'Vehicle Type',
      render: (_value: unknown, row: ServiceRequestTableRow) => (
        <VehicleTypeChip type={row.vehicle?.type} />
      ),
    },
    {
      key: 'title',
      header: 'Service Name',
      render: (_value: unknown, row: ServiceRequestTableRow) => (
        <span className="block min-w-[180px] text-[13px] font-semibold leading-5 text-foreground">
          {row.title}
        </span>
      ),
    },
    {
      key: 'mechanic',
      header: 'Mechanic Assigned',
      render: (_value: unknown, row: ServiceRequestTableRow) => (
        <span className="whitespace-nowrap text-[13px] font-medium text-foreground">
          {row.mechanic?.name ?? <span className="text-muted-foreground">—</span>}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (_value: unknown, row: ServiceRequestTableRow) => (
        <StatusBadge status={row.status} label={row.displayStatus} />
      ),
    },
    {
      key: 'requestedAt',
      header: 'Request Date',
      render: (_value: unknown, row: ServiceRequestTableRow) => (
        <BsDate
          date={row.requestedAt}
          format="YYYY-MM-DD"
          className="whitespace-nowrap font-mono text-[13px] font-medium text-foreground"
        />
      ),
    },
    {
      key: 'completedAt',
      header: 'Completed Date',
      render: (_value: unknown, row: ServiceRequestTableRow) => (
        <BsDate
          date={row.completedAt}
          format="YYYY-MM-DD"
          className="whitespace-nowrap font-mono text-[13px] font-medium text-foreground"
        />
      ),
    }
  );

  return (
    <DataTable
      columns={columns}
      data={rows}
      loading={loading}
      empty={!loading && rows.length === 0}
      emptyTitle={emptyTitle}
      emptyDescription={emptyDescription}
      emptyAction={emptyAction}
      rowKey={(row) => row.id}
      footer={footer}
    />
  );
}
