'use client';

import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Check, ChevronDown, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { DataTable, type DataTableProps } from '@/components/shared/data-table';
import { ErrorState } from '@/components/shared/error-state';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage, normaliseError } from '@/lib/api/errors';
import { cn } from '@/lib/utils';
import { useServiceRequests } from '../api/hooks';
import {
  useApproveServiceRequest,
  useAssignMechanic,
  useCancelServiceRequest,
  useMechanicAvailability,
  useUpdateServiceRequestStatus,
} from '../api/admin-hooks';
import type { ServiceRequest } from '../schemas/service-request';
import {
  adminServiceRequestTone,
  allowedAdminTransitions,
  formatServiceRequestDisplayStatus,
  type AdminServiceRequestTarget,
  type AdminServiceRequestTone,
  type MechanicAvailability,
} from '../schemas/admin-service-request';

const PAGE_SIZE = 5;

const STATUS_PILL_CLASSES: Record<AdminServiceRequestTone, string> = {
  warning: 'bg-warning-soft text-warning-soft-foreground',
  info: 'bg-info-soft text-info-soft-foreground',
  success: 'bg-success-soft text-success-soft-foreground',
  danger: 'bg-danger-soft text-danger-soft-foreground',
};

function mechanicAvailabilityLabel(mechanic: MechanicAvailability): string {
  if (mechanic.status === 'AVAILABLE') return 'Available';
  if (mechanic.status === 'BUSY') return 'Busy';
  return 'Off duty';
}

function MechanicCell({
  request,
  mechanics,
  loading,
  unavailable,
  assigning,
  onAssign,
}: {
  request: ServiceRequest;
  mechanics: MechanicAvailability[];
  loading: boolean;
  unavailable: boolean;
  assigning: boolean;
  onAssign: (request: ServiceRequest, mechanicId: string, mechanicName: string) => void;
}) {
  const currentId = request.mechanic?.id ?? '';
  const canAssign = request.status === 'APPROVED' || request.status === 'IN_PROGRESS';

  if (request.status === 'PENDING') {
    return (
      <div className="min-w-[150px]" title="Approve the request before assigning a mechanic">
        <Select disabled>
          <SelectTrigger
            aria-label={`Assign mechanic to ${request.code}`}
            className="h-9 w-[148px] rounded-lg bg-secondary/70 text-xs font-semibold"
          >
            <SelectValue placeholder="Approve first" />
          </SelectTrigger>
        </Select>
      </div>
    );
  }

  if (!canAssign) {
    return (
      <span className="block min-w-[130px] text-[13px] font-medium leading-5 text-foreground">
        {request.mechanic?.name ?? <span className="text-muted-foreground">—</span>}
      </span>
    );
  }

  const otherAvailable = mechanics.some(
    (mechanic) => mechanic.id !== currentId && mechanic.status === 'AVAILABLE'
  );
  const currentMissing =
    Boolean(currentId) &&
    Boolean(request.mechanic) &&
    !mechanics.some((mechanic) => mechanic.id === currentId);

  return (
    <div className="flex min-w-[156px] flex-col items-start gap-1.5">
      <Select
        value={currentId || undefined}
        onValueChange={(value) => {
          if (!value || value === currentId) return;
          const selected = mechanics.find((mechanic) => mechanic.id === value);
          onAssign(request, value, selected?.name ?? request.mechanic?.name ?? 'Mechanic');
        }}
        disabled={assigning || loading || unavailable}
      >
        <SelectTrigger
          aria-label={`Assign mechanic to ${request.code}`}
          className="h-9 w-[150px] rounded-lg bg-secondary/70 text-xs font-semibold"
        >
          <SelectValue
            placeholder={loading ? 'Loading...' : unavailable ? 'Unavailable' : 'Assign to'}
          />
        </SelectTrigger>
        <SelectContent>
          {currentMissing && request.mechanic && (
            <SelectItem value={currentId}>{request.mechanic.name}</SelectItem>
          )}
          {mechanics.map((mechanic) => {
            const isCurrent = mechanic.id === currentId;
            const disabled = !isCurrent && mechanic.status !== 'AVAILABLE';
            return (
              <SelectItem key={mechanic.id} value={mechanic.id} disabled={disabled}>
                {mechanic.name}
                {disabled ? ` (${mechanicAvailabilityLabel(mechanic)})` : ''}
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>

      {currentId && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              disabled={assigning || loading || unavailable || !otherAvailable}
              className="inline-flex h-7 items-center gap-1.5 rounded-lg bg-secondary px-2.5 text-[11px] font-semibold text-foreground/80 transition-colors hover:bg-secondary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw aria-hidden="true" className="h-3 w-3" />
              Change
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-[210px]">
            {mechanics
              .filter((mechanic) => mechanic.id !== currentId)
              .map((mechanic) => (
                <DropdownMenuItem
                  key={mechanic.id}
                  disabled={mechanic.status !== 'AVAILABLE'}
                  onSelect={() => onAssign(request, mechanic.id, mechanic.name)}
                >
                  <span className="flex-1">{mechanic.name}</span>
                  <span className="text-[10px] text-muted-foreground">
                    {mechanicAvailabilityLabel(mechanic)}
                  </span>
                </DropdownMenuItem>
              ))}
            {!otherAvailable && (
              <DropdownMenuItem disabled>No other mechanics available</DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}

export function AdminServiceRequests() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const rawPage = Number(searchParams.get('page') ?? '1');
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [assigningId, setAssigningId] = React.useState<string | null>(null);
  const [confirmComplete, setConfirmComplete] = React.useState<ServiceRequest | null>(null);
  const [cancelTarget, setCancelTarget] = React.useState<ServiceRequest | null>(null);
  const [cancelReason, setCancelReason] = React.useState('');
  const [cancelError, setCancelError] = React.useState<string | null>(null);

  const requestsQuery = useServiceRequests({
    page,
    limit: PAGE_SIZE,
    sort: 'requestedAt',
    order: 'desc',
  });
  const availabilityQuery = useMechanicAvailability();
  const approveMutation = useApproveServiceRequest();
  const assignMutation = useAssignMechanic();
  const statusMutation = useUpdateServiceRequestStatus();
  const cancelMutation = useCancelServiceRequest();

  const mechanics = availabilityQuery.data ?? [];

  function handlePageChange(nextPage: number) {
    const params = new URLSearchParams(searchParams.toString());
    if (nextPage <= 1) params.delete('page');
    else params.set('page', String(nextPage));
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  async function handleApprove(request: ServiceRequest) {
    setBusyId(request.id);
    try {
      await approveMutation.mutateAsync(request.id);
      toast({
        title: 'Request approved',
        description: `${request.code} is ready for mechanic assignment.`,
      });
    } catch (err) {
      const normalised = normaliseError(err);
      toast({
        title: 'Could not approve request',
        description: getErrorMessage(normalised.code, normalised.message),
        variant: 'destructive',
      });
      if (normalised.code === 'INVALID_STATE_TRANSITION' || normalised.code === 'NOT_FOUND') {
        void requestsQuery.refetch();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function applyStatus(request: ServiceRequest, target: AdminServiceRequestTarget) {
    setBusyId(request.id);
    try {
      await statusMutation.mutateAsync({ id: request.id, input: { status: target } });
      toast({
        title: target === 'COMPLETED' ? 'Request completed' : 'Task started',
        description:
          target === 'COMPLETED'
            ? `${request.code} is Completed. An invoice draft has been created.`
            : `${request.code} is now In Progress.`,
      });
    } catch (err) {
      const normalised = normaliseError(err);
      toast({
        title: 'Could not update request status',
        description: getErrorMessage(normalised.code, normalised.message),
        variant: 'destructive',
      });
      if (normalised.code === 'INVALID_STATE_TRANSITION' || normalised.code === 'NOT_FOUND') {
        void requestsQuery.refetch();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleAssign(request: ServiceRequest, mechanicId: string, mechanicName: string) {
    setAssigningId(request.id);
    try {
      await assignMutation.mutateAsync({ id: request.id, mechanicId });
      toast({
        title: 'Mechanic assigned',
        description: `${mechanicName} is assigned to ${request.code}.`,
      });
    } catch (err) {
      const normalised = normaliseError(err);
      toast({
        title: 'Could not assign mechanic',
        description: getErrorMessage(normalised.code, normalised.message),
        variant: 'destructive',
      });
      if (
        normalised.code === 'MECHANIC_AT_CAPACITY' ||
        normalised.code === 'INVALID_STATE_TRANSITION' ||
        normalised.code === 'NOT_FOUND'
      ) {
        void requestsQuery.refetch();
        void availabilityQuery.refetch();
      }
    } finally {
      setAssigningId(null);
    }
  }

  function handleStatusAction(request: ServiceRequest, target: AdminServiceRequestTarget) {
    if (target === 'APPROVED') {
      void handleApprove(request);
      return;
    }
    if (target === 'COMPLETED') {
      setConfirmComplete(request);
      return;
    }
    if (target === 'CANCELLED') {
      setCancelTarget(request);
      setCancelReason('');
      setCancelError(null);
      return;
    }
    void applyStatus(request, target);
  }

  async function handleCancelSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!cancelTarget) return;
    const reason = cancelReason.trim();
    if (reason.length < 2) {
      setCancelError('Cancellation reason must be at least 2 characters.');
      return;
    }
    setBusyId(cancelTarget.id);
    try {
      await cancelMutation.mutateAsync({
        id: cancelTarget.id,
        input: { cancelReason: reason },
      });
      toast({
        title: 'Request cancelled',
        description: `${cancelTarget.code} has been cancelled.`,
      });
      setCancelTarget(null);
      setCancelReason('');
      setCancelError(null);
    } catch (err) {
      const normalised = normaliseError(err);
      if (normalised.details?.length) {
        const detail = normalised.details.find((item) => item.field === 'cancelReason');
        setCancelError(detail?.message ?? getErrorMessage(normalised.code, normalised.message));
      } else {
        setCancelError(getErrorMessage(normalised.code, normalised.message));
      }
      if (normalised.code === 'INVALID_STATE_TRANSITION' || normalised.code === 'NOT_FOUND') {
        void requestsQuery.refetch();
      }
    } finally {
      setBusyId(null);
    }
  }

  function renderStatusCell(request: ServiceRequest) {
    const label = formatServiceRequestDisplayStatus(request.displayStatus);
    const tone = adminServiceRequestTone(request.status, request.displayStatus);
    const transitions = allowedAdminTransitions(request.status, Boolean(request.mechanic));
    const pending = busyId === request.id;

    if (pending) {
      return (
        <span className="inline-flex h-8 items-center gap-2 rounded-full bg-muted px-3 text-xs font-semibold text-muted-foreground">
          <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
          Updating...
        </span>
      );
    }

    return (
      <div className="flex min-w-[118px] flex-col items-start gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild disabled={transitions.length === 0}>
            <button
              type="button"
              aria-label={`Change status for ${request.code}`}
              disabled={transitions.length === 0}
              className={cn(
                'inline-flex h-8 items-center gap-2 rounded-full px-3 text-xs font-semibold leading-none transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-100',
                STATUS_PILL_CLASSES[tone]
              )}
            >
              <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
              <span>{label}</span>
              <ChevronDown aria-hidden="true" className="h-3.5 w-3.5 opacity-80" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-[190px]">
            {transitions.map((transition) => (
              <DropdownMenuItem
                key={transition.target}
                onSelect={() => handleStatusAction(request, transition.target)}
                className={cn(
                  transition.target === 'CANCELLED' && 'text-destructive focus:text-destructive'
                )}
              >
                {transition.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {request.status === 'PENDING' && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleApprove(request)}
            className="h-8 w-full justify-center gap-1.5 rounded-lg border-success/40 bg-success-soft/40 text-xs font-semibold text-success hover:bg-success-soft"
          >
            <Check aria-hidden="true" className="h-3.5 w-3.5" />
            Approve
          </Button>
        )}
      </div>
    );
  }

  const items = requestsQuery.data?.data ?? [];
  const meta = requestsQuery.data?.meta;
  const availabilityLoading = availabilityQuery.isPending;
  const availabilityUnavailable = availabilityQuery.isError;

  const columns: DataTableProps<ServiceRequest>['columns'] = [
    {
      key: 'sn',
      header: 'SN',
      className: 'w-[56px]',
      render: (_v: unknown, row: ServiceRequest) => {
        const index = items.findIndex((item) => item.id === row.id);
        return (
          <span className="font-mono text-xs font-semibold text-foreground/80">
            {(page - 1) * PAGE_SIZE + index + 1}
          </span>
        );
      },
    },
    {
      key: 'customerCode',
      header: 'Cust-ID',
      render: (_v: unknown, row: ServiceRequest) => (
        <span className="whitespace-nowrap font-mono text-xs font-medium text-foreground/80">
          {row.customer?.code ?? '—'}
        </span>
      ),
    },
    {
      key: 'customerName',
      header: 'Customer Name',
      render: (_v: unknown, row: ServiceRequest) => (
        <span className="block min-w-[130px] max-w-[180px] text-[13px] font-bold leading-5 text-foreground">
          {row.customer?.name ?? '—'}
        </span>
      ),
    },
    {
      key: 'vehicleId',
      header: 'Vehicle ID',
      render: (_v: unknown, row: ServiceRequest) => (
        <span className="whitespace-nowrap font-mono text-xs font-bold text-teal">
          {row.vehicle?.code ?? '—'}
        </span>
      ),
    },
    {
      key: 'issue',
      header: 'Issue / Requested Service',
      render: (_v: unknown, row: ServiceRequest) => (
        <div className="min-w-[190px] max-w-[250px]">
          <p className="text-[13px] font-bold leading-5 text-foreground">{row.title}</p>
          {row.issueDescription && (
            <p className="mt-1 line-clamp-3 text-[11px] leading-4 text-muted-foreground">
              {row.issueDescription}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'mechanic',
      header: 'Mechanic',
      render: (_v: unknown, row: ServiceRequest) => (
        <MechanicCell
          request={row}
          mechanics={mechanics}
          loading={availabilityLoading}
          unavailable={availabilityUnavailable}
          assigning={assigningId === row.id}
          onAssign={handleAssign}
        />
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (_v: unknown, row: ServiceRequest) => renderStatusCell(row),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Service Requests"
        description="View service requests, status and change accordingly."
      />

      {requestsQuery.isError ? (
        <div className="rounded-xl border border-border bg-card shadow-sm">
          <ErrorState
            title="Could not load service requests"
            description={getErrorMessage(requestsQuery.error.code, requestsQuery.error.message)}
            action={
              <Button variant="outline" size="sm" onClick={() => requestsQuery.refetch()}>
                <RefreshCw />
                Try Again
              </Button>
            }
          />
        </div>
      ) : (
        <DataTable<ServiceRequest>
          columns={columns}
          data={items}
          loading={requestsQuery.isPending}
          rowKey={(row) => row.id}
          emptyTitle="No service requests"
          emptyDescription="Customer service requests will appear here for approval and assignment."
          footer={
            meta && meta.total > 0 ? (
              <Pagination
                embedded
                page={page}
                pageSize={PAGE_SIZE}
                total={meta.total}
                itemLabel="requests"
                onPageChange={handlePageChange}
              />
            ) : undefined
          }
        />
      )}

      <ConfirmDialog
        open={confirmComplete !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmComplete(null);
        }}
        title="Mark request as completed?"
        description={
          confirmComplete
            ? `${confirmComplete.code} (${confirmComplete.customer?.name ?? 'customer'}) will be marked as Completed. An invoice draft will be created for this service request.`
            : undefined
        }
        confirmLabel="Mark as Completed"
        onConfirm={() => {
          const target = confirmComplete;
          if (target) void applyStatus(target, 'COMPLETED');
        }}
      />

      <Dialog
        open={cancelTarget !== null}
        onOpenChange={(open) => {
          if (!open && busyId === null) {
            setCancelTarget(null);
            setCancelReason('');
            setCancelError(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-[460px]">
          <DialogHeader>
            <DialogTitle>Cancel Service Request</DialogTitle>
            <DialogDescription>
              {cancelTarget
                ? `Cancel ${cancelTarget.code} for ${cancelTarget.customer?.name ?? 'this customer'}? A reason is required and used parts are reversed.`
                : undefined}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCancelSubmit} className="space-y-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="cancel-reason" className="text-[13px] font-semibold">
                Cancellation Reason <span className="text-primary">*</span>
              </Label>
              <Textarea
                id="cancel-reason"
                value={cancelReason}
                onChange={(event) => {
                  setCancelReason(event.target.value);
                  if (cancelError) setCancelError(null);
                }}
                placeholder="Explain why this request is being cancelled..."
                disabled={busyId !== null}
                aria-invalid={Boolean(cancelError)}
              />
              {cancelError && (
                <p role="alert" className="text-xs leading-4 text-destructive">
                  {cancelError}
                </p>
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setCancelTarget(null);
                  setCancelReason('');
                  setCancelError(null);
                }}
                disabled={busyId !== null}
              >
                Keep Request
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={busyId !== null || cancelReason.trim().length < 2}
              >
                {busyId !== null ? <Loader2 className="animate-spin" /> : null}
                {busyId !== null ? 'Cancelling...' : 'Cancel Request'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
