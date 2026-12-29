'use client';

import * as React from 'react';
import { ArrowRight, Car, ClipboardList, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { Pagination } from '@/components/shared/pagination';
import { useDeleteVehicle, useVehicles } from '@/features/vehicles/api/hooks';
import { vehicleTypeLabel, type Vehicle } from '@/features/vehicles/schemas/vehicle';
import { normaliseError, getErrorMessage } from '@/lib/api/errors';
import { useToast } from '@/hooks/use-toast';
import { VehicleForm } from './vehicle-form';
import { VehicleServiceLogDialog } from './vehicle-service-log-dialog';

const PAGE_SIZE = 50;

export function VehicleList() {
  const { toast } = useToast();
  const [page, setPage] = React.useState(1);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingVehicle, setEditingVehicle] = React.useState<Vehicle | undefined>(undefined);
  const [removeTarget, setRemoveTarget] = React.useState<Vehicle | null>(null);
  const [serviceLogVehicle, setServiceLogVehicle] = React.useState<Vehicle | null>(null);

  const { data, isPending, isError, error, refetch } = useVehicles({
    page,
    limit: PAGE_SIZE,
    order: 'desc',
    status: 'all',
  });
  const deleteMutation = useDeleteVehicle();

  const vehicles = data?.data ?? [];
  const meta = data?.meta;
  const normalisedError = isError ? normaliseError(error) : null;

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
          description: `${target.name} has been removed from your garage.`,
        });
      },
      onError: (err) => {
        const deleteError = normaliseError(err);
        toast({
          title: 'Could not remove vehicle',
          description: getErrorMessage(deleteError.code, deleteError.message),
          variant: 'destructive',
        });
        void refetch();
      },
    });
  }

  return (
    <div className="space-y-5">
      <div className="space-y-4">
        <h1 className="text-[26px] font-bold leading-tight tracking-[-0.02em] text-foreground lg:text-[30px]">
          My Vehicles
        </h1>
        <Button
          type="button"
          variant="info"
          onClick={openAdd}
          className="h-10 rounded-lg px-4 text-sm font-semibold shadow-sm"
        >
          <Plus />
          Add Vehicle
        </Button>
      </div>

      {isPending && <VehicleGridSkeleton />}

      {!isPending && isError && normalisedError && (
        <div className="rounded-xl border border-border bg-card shadow-sm">
          <ErrorState
            title={
              normalisedError.status === 404 ? 'Vehicles not found' : 'Could not load your vehicles'
            }
            description={
              normalisedError.status === 404
                ? 'We could not find the vehicles for this account.'
                : getErrorMessage(normalisedError.code, normalisedError.message)
            }
            action={
              normalisedError.status !== 404 ? (
                <Button variant="outline" size="sm" onClick={() => refetch()}>
                  <RefreshCw />
                  Try Again
                </Button>
              ) : undefined
            }
          />
        </div>
      )}

      {!isPending && !isError && vehicles.length === 0 && (
        <div className="rounded-xl border border-border bg-card shadow-sm">
          <EmptyState
            title="No vehicles yet"
            description="Add your motorcycle, car, or scooter to start requesting workshop services."
            action={
              <Button type="button" variant="info" onClick={openAdd}>
                <Plus />
                Add Vehicle
              </Button>
            }
          />
        </div>
      )}

      {!isPending && !isError && vehicles.length > 0 && (
        <>
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {vehicles.map((vehicle) => (
              <VehicleCard
                key={vehicle.id}
                vehicle={vehicle}
                onEdit={() => openEdit(vehicle)}
                onRemove={() => setRemoveTarget(vehicle)}
                onViewServiceLog={() => setServiceLogVehicle(vehicle)}
              />
            ))}
            <AddVehicleTile onClick={openAdd} />
          </div>

          {meta && meta.total > PAGE_SIZE && (
            <Pagination
              page={meta.page}
              pageSize={PAGE_SIZE}
              total={meta.total}
              onPageChange={setPage}
              itemLabel="vehicles"
              className="bg-card"
            />
          )}
        </>
      )}

      <VehicleForm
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

interface VehicleCardProps {
  vehicle: Vehicle;
  onEdit: () => void;
  onRemove: () => void;
  onViewServiceLog: () => void;
}

function VehicleCard({ vehicle, onEdit, onRemove, onViewServiceLog }: VehicleCardProps) {
  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-shadow hover:shadow-md">
      <div className="relative h-44 w-full overflow-hidden bg-muted">
        {vehicle.photoUrl ? (
          // Signed API URLs cannot be configured as Next.js remote image hosts.
          <img
            src={vehicle.photoUrl}
            alt={vehicle.name}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-secondary/70">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-background text-muted-foreground shadow-sm">
              <Car aria-hidden="true" className="h-8 w-8" strokeWidth={1.5} />
            </span>
          </div>
        )}

        <div className="absolute left-3 top-3 flex items-center gap-0.5 rounded-full bg-background/95 p-1 shadow-sm backdrop-blur-sm">
          <button
            type="button"
            onClick={onEdit}
            aria-label={`Edit ${vehicle.name}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            <Pencil aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${vehicle.name}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-danger-soft hover:text-danger-soft-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            <Trash2 aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h2 className="border-b border-border pb-3 text-[17px] font-bold leading-snug text-foreground">
          {vehicle.name}
        </h2>

        <dl>
          <div className="grid grid-cols-2 gap-3 border-b border-border py-3">
            <VehicleMeta label="Type" value={vehicleTypeLabel(vehicle.type)} />
            <VehicleMeta label="Plate Number" value={vehicle.plateNumber} />
          </div>
          <div className="grid grid-cols-2 gap-3 py-3">
            <VehicleMeta label="Brand" value={vehicle.brand} />
            <VehicleMeta label="Model" value={vehicle.model} />
          </div>
        </dl>

        <div className="mt-auto pt-4">
          <Button
            type="button"
            variant="secondary"
            onClick={onViewServiceLog}
            className="h-9 w-full rounded-lg text-[13px] font-semibold text-foreground !shadow-none hover:bg-secondary/80"
          >
            <ClipboardList className="h-4 w-4" strokeWidth={1.75} />
            View Service Log
          </Button>
        </div>
      </div>
    </article>
  );
}

function VehicleMeta({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-medium uppercase tracking-[0.04em] text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-0.5 break-words text-[13px] font-medium leading-5 text-foreground">
        {value}
      </dd>
    </div>
  );
}

function AddVehicleTile({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex min-h-[360px] flex-col items-center justify-center rounded-xl border-2 border-dashed border-border bg-card/70 px-6 py-8 text-center transition-colors hover:border-info/50 hover:bg-info-soft/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-info-soft text-info-soft-foreground transition-transform group-hover:scale-105">
        <Plus aria-hidden="true" className="h-6 w-6" strokeWidth={2} />
      </span>
      <span className="mt-4 text-base font-bold text-foreground">Add Another Vehicle</span>
      <span className="mt-1.5 max-w-[210px] text-xs leading-5 text-muted-foreground">
        Register motorcycle, car, or scooter with plate details
      </span>
      <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-info">
        Get Started
        <ArrowRight
          aria-hidden="true"
          className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
        />
      </span>
    </button>
  );
}

function VehicleGridSkeleton() {
  return (
    <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3" aria-label="Loading vehicles">
      {[1, 2, 3].map((item) => (
        <div
          key={item}
          className="overflow-hidden rounded-xl border border-border bg-card shadow-sm"
        >
          <div className="h-44 w-full animate-pulse bg-muted" />
          <div className="space-y-3 p-5">
            <div className="h-5 w-3/4 animate-pulse rounded bg-muted" />
            <div className="h-px w-full bg-border" />
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <div className="h-2.5 w-12 animate-pulse rounded bg-muted" />
                <div className="h-3.5 w-20 animate-pulse rounded bg-muted" />
              </div>
              <div className="space-y-1.5">
                <div className="h-2.5 w-20 animate-pulse rounded bg-muted" />
                <div className="h-3.5 w-24 animate-pulse rounded bg-muted" />
              </div>
            </div>
            <div className="h-px w-full bg-border" />
            <div className="h-9 w-full animate-pulse rounded-lg bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}
