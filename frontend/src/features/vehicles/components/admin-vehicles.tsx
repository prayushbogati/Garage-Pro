'use client';

import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { CalendarClock, Car, MoreVertical, Plus, RefreshCw, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { BsDate } from '@/components/shared/bs-date';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { DataTable, type DataTableProps } from '@/components/shared/data-table';
import { ErrorState } from '@/components/shared/error-state';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { SearchInput } from '@/components/shared/search-input';
import { Skeleton } from '@/components/shared/skeletons';
import { StatCard } from '@/components/shared/stat-card';
import { StatusBadge, type StatusTone } from '@/components/shared/status-badge';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage, normaliseError } from '@/lib/api/errors';
import { getVehicleServiceDueInfo, vehicleTypeLabel } from '@/lib/format/vehicle';
import { useDeleteVehicle, useVehicles, useVehicleStats } from '@/features/vehicles/api/hooks';
import {
  VEHICLE_TYPE_OPTIONS,
  VEHICLE_TYPES,
  type Vehicle,
} from '@/features/vehicles/schemas/vehicle';
import { VehicleForm } from './vehicle-form';
import { VehicleServiceLogDialog } from './vehicle-service-log-dialog';

const PAGE_SIZE = 5;

const DUE_TONE_TO_STATUS: Record<'danger' | 'warning' | 'neutral', StatusTone> = {
  danger: 'danger',
  warning: 'warning',
  neutral: 'neutral',
};

export function AdminVehicles() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const rawPage = Number(searchParams.get('page') ?? '1');
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const search = searchParams.get('search') ?? '';
  const typeParam = searchParams.get('type');
  const typeFilter = VEHICLE_TYPES.find((value) => value === typeParam);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingVehicle, setEditingVehicle] = React.useState<Vehicle | undefined>(undefined);
  const [removeTarget, setRemoveTarget] = React.useState<Vehicle | null>(null);
  const [serviceLogVehicle, setServiceLogVehicle] = React.useState<Vehicle | null>(null);

  const statsQuery = useVehicleStats();
  const vehiclesQuery = useVehicles({
    page,
    limit: PAGE_SIZE,
    order: 'desc',
    status: 'all',
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(typeFilter ? { type: typeFilter } : {}),
  });
  const deleteMutation = useDeleteVehicle();

  function updateParams(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === '') params.delete(key);
      else params.set(key, value);
    });
    const queryString = params.toString();
    router.replace(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false });
  }

  function handleSearchChange(value: string) {
    updateParams({ search: value.trim() || null, page: null });
  }

  function handleTypeChange(value: string) {
    updateParams({ type: value === 'all' ? null : value, page: null });
  }

  function handlePageChange(nextPage: number) {
    updateParams({ page: nextPage > 1 ? String(nextPage) : null });
  }

  function openAdd() {
    setEditingVehicle(undefined);
    setFormOpen(true);
  }

  function openEdit(vehicle: Vehicle) {
    setEditingVehicle(vehicle);
    setFormOpen(true);
  }

  function handleDelete() {
    if (!removeTarget) return;
    const target = removeTarget;
    deleteMutation.mutate(target.id, {
      onSuccess: () => {
        toast({
          title: 'Vehicle removed',
          description: `${target.name} (${target.plateNumber}) has been removed.`,
        });
      },
      onError: (err) => {
        const error = normaliseError(err);
        toast({
          title: 'Could not remove vehicle',
          description: getErrorMessage(error.code, error.message),
          variant: 'destructive',
        });
        void vehiclesQuery.refetch();
      },
    });
  }

  const columns: DataTableProps<Vehicle>['columns'] = [
    {
      key: 'code',
      header: 'Vehicle ID',
      render: (_value, row) => (
        <div className="min-w-0">
          <p className="font-mono text-xs font-medium text-foreground">{row.code}</p>
          {row.modelYear && (
            <p className="font-mono text-[11px] leading-4 text-muted-foreground">
              {row.modelYear} Model
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'name',
      header: 'Vehicle',
      render: (_value, row) => (
        <div className="min-w-0">
          <p className="text-[13px] font-bold leading-5 text-foreground">{row.name}</p>
          <p className="text-[11px] font-medium uppercase leading-4 tracking-[0.03em] text-info">
            {vehicleTypeLabel(row.type)} · {row.brand} {row.model}
          </p>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Owner',
      render: (_value, row) => (
        <div className="min-w-0">
          <p className="text-[13px] font-bold leading-5 text-foreground">{row.customer.name}</p>
          <p className="font-mono text-[11px] leading-4 text-muted-foreground">
            {row.customer.phone}
          </p>
        </div>
      ),
    },
    {
      key: 'lastServicedAt',
      header: 'Last Serviced Date',
      render: (_value, row) => {
        const due = getVehicleServiceDueInfo(row.nextServiceDueAt);
        return (
          <div className="space-y-1">
            <BsDate
              date={row.lastServicedAt}
              format="D MMMM YYYY"
              className="block text-[13px] font-semibold text-foreground"
            />
            {due ? (
              <StatusBadge status="DERIVED" label={due.label} tone={DUE_TONE_TO_STATUS[due.tone]} />
            ) : row.nextServiceDueAt ? (
              <span className="block text-[11px] text-muted-foreground">
                Next: <BsDate date={row.nextServiceDueAt} format="D MMMM YYYY" />
              </span>
            ) : (
              <span className="block text-[11px] text-muted-foreground">No schedule</span>
            )}
          </div>
        );
      },
    },
    {
      key: 'id',
      header: 'Actions',
      render: (_value, row) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={`Actions for ${row.plateNumber}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              <MoreVertical className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[190px]">
            <DropdownMenuItem onSelect={() => setServiceLogVehicle(row)}>
              View Service Log
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => openEdit(row)}>Edit Vehicle</DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => setRemoveTarget(row)}
              className="text-destructive focus:bg-danger-soft focus:text-danger-soft-foreground"
            >
              Remove Vehicle
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  const vehicles = vehiclesQuery.data?.data ?? [];
  const meta = vehiclesQuery.data?.meta;
  const stats = statsQuery.data?.data;
  const hasFilters = Boolean(search.trim() || typeFilter);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Vehicles"
        description="Review and manage every vehicle registered at the workshop."
      />

      <div className="flex flex-col gap-4 xl:flex-row xl:items-stretch">
        <div className="grid flex-1 gap-4 sm:grid-cols-3">
          {statsQuery.isPending ? (
            [0, 1, 2].map((i) => (
              <div key={i} className="rounded-xl border border-border bg-card p-5 shadow-sm">
                <Skeleton width="55%" height="0.75rem" />
                <div className="mt-4">
                  <Skeleton width="35%" height="1.75rem" />
                </div>
              </div>
            ))
          ) : statsQuery.isError ? (
            <div className="sm:col-span-3">
              <div className="rounded-xl border border-border bg-card px-5 py-4 text-sm text-muted-foreground shadow-sm">
                Could not load vehicle stats:{' '}
                {getErrorMessage(statsQuery.error.code, statsQuery.error.message)}
              </div>
            </div>
          ) : (
            <>
              <StatCard
                title="Total Registered"
                value={stats?.totalRegistered ?? 0}
                icon={<Car />}
                iconTone="success"
              />
              <StatCard
                title="In Active Bays"
                value={stats?.inActiveBays ?? 0}
                icon={<Wrench />}
                iconTone="info"
              />
              <StatCard
                title="Due for Service"
                value={stats?.dueForService ?? 0}
                icon={<CalendarClock />}
                iconTone="brand"
              />
            </>
          )}
        </div>
        <Button
          type="button"
          onClick={openAdd}
          className="h-12 rounded-xl px-6 text-sm font-bold shadow-sm xl:h-auto xl:min-w-[220px]"
        >
          <Plus />
          Register Vehicle
          <Car />
        </Button>
      </div>

      <section className="rounded-xl border border-border bg-card p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <SearchInput
            value={search}
            onChange={handleSearchChange}
            placeholder="Search by plate number, make, model…"
            className="w-full lg:max-w-[460px]"
          />
          <Select value={typeFilter ?? 'all'} onValueChange={handleTypeChange}>
            <SelectTrigger className="h-11 w-full lg:w-[220px]" aria-label="Filter by vehicle type">
              <SelectValue placeholder="All Types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              {VEHICLE_TYPE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </section>

      {vehiclesQuery.isError ? (
        <div className="rounded-xl border border-border bg-card shadow-sm">
          <ErrorState
            title="Could not load vehicles"
            description={getErrorMessage(vehiclesQuery.error.code, vehiclesQuery.error.message)}
            action={
              <Button variant="outline" size="sm" onClick={() => vehiclesQuery.refetch()}>
                <RefreshCw />
                Try Again
              </Button>
            }
          />
        </div>
      ) : (
        <DataTable<Vehicle>
          columns={columns}
          data={vehicles}
          loading={vehiclesQuery.isPending}
          rowKey={(row) => row.id}
          emptyTitle={hasFilters ? 'No matching vehicles' : 'No vehicles registered yet'}
          emptyDescription={
            hasFilters
              ? 'Try a different search term or vehicle type.'
              : 'Register a customer vehicle to start tracking its service history.'
          }
          emptyAction={
            !hasFilters ? (
              <Button type="button" onClick={openAdd}>
                <Plus />
                Register Vehicle
              </Button>
            ) : undefined
          }
          footer={
            meta && meta.total > 0 ? (
              <Pagination
                embedded
                page={meta.page}
                pageSize={PAGE_SIZE}
                total={meta.total}
                onPageChange={handlePageChange}
                itemLabel="registered vehicles"
              />
            ) : undefined
          }
        />
      )}

      <VehicleForm
        adminMode
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingVehicle(undefined);
        }}
        vehicle={editingVehicle}
        onSuccess={() => {}}
      />

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onOpenChange={(open) => {
          if (!open) setRemoveTarget(null);
        }}
        title="Remove Vehicle"
        description={
          removeTarget
            ? `Remove ${removeTarget.name} (${removeTarget.plateNumber})? Vehicles with open service requests cannot be removed.`
            : undefined
        }
        confirmLabel="Remove"
        destructive
        onConfirm={handleDelete}
      />

      <VehicleServiceLogDialog
        vehicle={serviceLogVehicle}
        onOpenChange={(open) => {
          if (!open) setServiceLogVehicle(null);
        }}
      />
    </div>
  );
}
