'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, Car, ClipboardList, RefreshCw, Users, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BsDate } from '@/components/shared/bs-date';
import { ErrorState } from '@/components/shared/error-state';
import { InitialsAvatar } from '@/components/shared/initials-avatar';
import { Skeleton } from '@/components/shared/skeletons';
import { StatCard } from '@/components/shared/stat-card';
import { StatusBadge } from '@/components/shared/status-badge';
import { VehicleTypeChip } from '@/components/shared/vehicle-type-chip';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage, normaliseError } from '@/lib/api/errors';
import { cn } from '@/lib/utils';
import { getVehicleServiceDueInfo, vehicleTypeLabel } from '@/lib/format/vehicle';
import { useCurrentUser } from '@/features/auth/api/use-current-user';
import {
  useAdminCustomerVehicleCounts,
  useAdminDashboard,
  useAdminMechanicsLookup,
  useAdminRecentCustomers,
  useAdminRecentVehicles,
} from '../api/admin-hooks';
import {
  useApprovals,
  useApprovalsCount,
  useApproveApplicant,
  useDeclineApplicant,
} from '@/features/approvals/api/hooks';
import { ApprovalCard } from '@/features/approvals/components/approval-card';
import { ApprovalsModal } from '@/features/approvals/components/approvals-modal';
import type { ApprovalApplicant } from '@/features/approvals/schemas/approval';

const PREVIEW_LIMIT = 3;
const MECHANIC_PREVIEW_LIMIT = 4;

const TONES = ['success', 'info', 'brand', 'warning'] as const;

function toneForName(name: string): (typeof TONES)[number] {
  const total = Array.from(name).reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return TONES[total % TONES.length];
}

function SectionLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1 text-xs font-bold text-primary transition-colors hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-2"
    >
      {label}
      <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
    </Link>
  );
}

function SectionCard({
  icon,
  title,
  href,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  href: string;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-5">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-info-soft text-info-soft-foreground [&_svg]:h-4 [&_svg]:w-4"
          >
            {icon}
          </span>
          <h2 className="text-[15px] font-bold leading-6 text-foreground">{title}</h2>
        </div>
        <SectionLink href={href} label="View All" />
      </div>
      {children}
    </section>
  );
}

function TableSkeleton({ rows = 4, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="space-y-3 px-5 pb-5" aria-label="Loading table">
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div
          key={rowIndex}
          className="grid gap-4"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: cols }).map((__, colIndex) => (
            <Skeleton key={colIndex} height="1rem" width={colIndex === 0 ? '70%' : '55%'} />
          ))}
        </div>
      ))}
    </div>
  );
}

function TableError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="px-5 pb-5">
      <ErrorState
        title="Could not load this section"
        description={message}
        action={
          <Button variant="outline" size="sm" onClick={onRetry}>
            <RefreshCw />
            Try Again
          </Button>
        }
      />
    </div>
  );
}

const TH_CLASS =
  'whitespace-nowrap px-5 py-2.5 text-left font-mono text-[10.5px] font-bold uppercase tracking-[0.06em] text-muted-foreground';
const TD_CLASS = 'px-5 py-3.5 align-middle text-sm text-foreground';

export function AdminDashboard() {
  const { toast } = useToast();
  const { data: currentUser } = useCurrentUser();
  const [approvalsOpen, setApprovalsOpen] = React.useState(false);
  const [pendingApprovalId, setPendingApprovalId] = React.useState<string | null>(null);

  const dashboardQuery = useAdminDashboard();
  const approvalsQuery = useApprovals('');
  const approvalsCountQuery = useApprovalsCount();
  const approveMutation = useApproveApplicant();
  const declineMutation = useDeclineApplicant();

  const recentCustomersQuery = useAdminRecentCustomers();
  const recentCustomerIds = React.useMemo(
    () => (recentCustomersQuery.data?.data ?? []).map((customer) => customer.id),
    [recentCustomersQuery.data]
  );
  const customerDetailQueries = useAdminCustomerVehicleCounts(recentCustomerIds);

  const recentVehiclesQuery = useAdminRecentVehicles();
  const mechanicsLookupQuery = useAdminMechanicsLookup();

  const dashboard = dashboardQuery.data?.data;
  const counts = dashboard?.counts;
  const pendingApprovals = approvalsQuery.data?.data ?? [];
  const pendingCount = approvalsCountQuery.data?.data.count ?? pendingApprovals.length;
  const previewApplicants = pendingApprovals.slice(0, PREVIEW_LIMIT);

  const mechanicsOnDuty = React.useMemo(
    () => (dashboard?.mechanics ?? []).filter((mechanic) => mechanic.isOnDuty).length,
    [dashboard]
  );

  const vehicleCountById = React.useMemo(() => {
    const map = new Map<string, number | null>();
    recentCustomerIds.forEach((id, index) => {
      const detail = customerDetailQueries[index]?.data;
      map.set(id, detail ? detail.vehicles.length : null);
    });
    return map;
  }, [recentCustomerIds, customerDetailQueries]);

  const mechanicLookupById = React.useMemo(() => {
    const map = new Map<string, { specialization: string | null; phone: string | null }>();
    (mechanicsLookupQuery.data?.data ?? []).forEach((mechanic) => {
      map.set(mechanic.id, { specialization: mechanic.specialization, phone: mechanic.phone });
    });
    return map;
  }, [mechanicsLookupQuery.data]);

  async function handleApprove(applicant: ApprovalApplicant) {
    setPendingApprovalId(applicant.id);
    try {
      await approveMutation.mutateAsync(applicant.id);
      toast({
        title: 'Mechanic approved',
        description: `${applicant.fullName} can now log in to the mechanic portal.`,
      });
    } catch (err) {
      const error = normaliseError(err);
      toast({
        title: 'Could not approve applicant',
        description: getErrorMessage(error.code, error.message),
        variant: 'destructive',
      });
      if (error.code === 'NOT_FOUND') void approvalsQuery.refetch();
    } finally {
      setPendingApprovalId(null);
    }
  }

  async function handleDecline(applicant: ApprovalApplicant) {
    setPendingApprovalId(applicant.id);
    try {
      await declineMutation.mutateAsync(applicant.id);
      toast({
        title: 'Application declined',
        description: `${applicant.fullName}'s sign-up request was declined.`,
      });
    } catch (err) {
      const error = normaliseError(err);
      toast({
        title: 'Could not decline applicant',
        description: getErrorMessage(error.code, error.message),
        variant: 'destructive',
      });
      if (error.code === 'NOT_FOUND') void approvalsQuery.refetch();
    } finally {
      setPendingApprovalId(null);
    }
  }

  const displayName = currentUser?.fullName?.trim() || 'Admin';

  return (
    <div className="space-y-6">
      <section className="rounded-xl bg-primary px-6 py-5 text-primary-foreground shadow-sm">
        <h1 className="text-[22px] font-bold leading-tight tracking-[-0.01em]">
          Welcome back, {displayName} 👋
        </h1>
        <p className="mt-1 text-sm text-primary-foreground/80">
          Here is your live workshop summary.
        </p>
      </section>

      {dashboardQuery.isError ? (
        <div className="rounded-xl border border-border bg-card shadow-sm">
          <ErrorState
            title="Could not load the admin dashboard"
            description={getErrorMessage(dashboardQuery.error.code, dashboardQuery.error.message)}
            action={
              <Button variant="outline" size="sm" onClick={() => dashboardQuery.refetch()}>
                <RefreshCw />
                Try Again
              </Button>
            }
          />
        </div>
      ) : (
        <>
          <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-warning" />
                  <h2 className="text-[15px] font-bold leading-6 text-foreground">
                    Account Approval Requests
                  </h2>
                  {pendingCount > 0 && (
                    <span className="inline-flex items-center rounded-full border border-warning/30 bg-warning-soft px-2.5 py-0.5 text-[11px] font-bold leading-tight text-warning-soft-foreground">
                      {pendingCount} Pending
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  New Mechanic sign-ups awaiting your approval.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setApprovalsOpen(true)}
                className="inline-flex items-center gap-1 text-xs font-bold text-info transition-colors hover:text-info/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-2"
              >
                View All Requests ({pendingCount})
              </button>
            </div>

            <div className="mt-4">
              {approvalsQuery.isError ? (
                <p className="text-xs text-muted-foreground">
                  {getErrorMessage(approvalsQuery.error.code, approvalsQuery.error.message)}
                </p>
              ) : approvalsQuery.isPending ? (
                <div className="grid gap-4 md:grid-cols-3">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="space-y-3 rounded-xl border border-border p-4">
                      <Skeleton width="60%" height="0.875rem" />
                      <Skeleton height="3rem" radius="0.5rem" />
                      <Skeleton width="45%" height="0.75rem" />
                      <div className="grid grid-cols-2 gap-2">
                        <Skeleton height="2rem" radius="0.5rem" />
                        <Skeleton height="2rem" radius="0.5rem" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : previewApplicants.length === 0 ? (
                <p className="rounded-lg bg-muted/60 px-4 py-5 text-center text-xs text-muted-foreground">
                  No pending mechanic sign-ups right now.
                </p>
              ) : (
                <div className="grid gap-4 md:grid-cols-3">
                  {previewApplicants.map((applicant) => (
                    <ApprovalCard
                      key={applicant.id}
                      applicant={applicant}
                      pending={pendingApprovalId === applicant.id}
                      onApprove={handleApprove}
                      onDecline={handleDecline}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {dashboardQuery.isPending ? (
              [0, 1, 2, 3].map((i) => (
                <div key={i} className="rounded-xl border border-border bg-card p-5 shadow-sm">
                  <Skeleton width="55%" height="0.75rem" />
                  <div className="mt-4">
                    <Skeleton width="35%" height="1.75rem" />
                  </div>
                </div>
              ))
            ) : (
              <>
                <StatCard
                  title="Registered Customers"
                  value={counts?.registeredCustomers ?? 0}
                  icon={<Users />}
                  iconTone="info"
                />
                <StatCard
                  title="Registered Vehicles"
                  value={counts?.registeredVehicles ?? 0}
                  icon={<Car />}
                  iconTone="success"
                />
                <StatCard
                  title="Mechanics On Duty"
                  value={mechanicsOnDuty}
                  icon={<Wrench />}
                  iconTone="warning"
                />
                <StatCard
                  title="Ongoing Services"
                  value={counts?.ongoingServices ?? 0}
                  icon={<ClipboardList />}
                  iconTone="brand"
                />
              </>
            )}
          </div>

          <SectionCard icon={<Users />} title="Customer Information" href="/admin/customers">
            {recentCustomersQuery.isError ? (
              <TableError
                message={getErrorMessage(
                  recentCustomersQuery.error.code,
                  recentCustomersQuery.error.message
                )}
                onRetry={() => recentCustomersQuery.refetch()}
              />
            ) : recentCustomersQuery.isPending ? (
              <TableSkeleton rows={4} cols={4} />
            ) : (recentCustomersQuery.data?.data.length ?? 0) === 0 ? (
              <p className="px-5 pb-5 text-sm text-muted-foreground">
                No customers registered yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-y border-border bg-table-head">
                      <th className={TH_CLASS}>Customer</th>
                      <th className={TH_CLASS}>Phone Number</th>
                      <th className={TH_CLASS}>Vehicles Registered</th>
                      <th className={TH_CLASS}>Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {recentCustomersQuery.data?.data.map((customer) => {
                      const vehicleCount = vehicleCountById.get(customer.id);
                      return (
                        <tr key={customer.id} className="transition-colors hover:bg-surface/80">
                          <td className={TD_CLASS}>
                            <div className="flex items-center gap-3">
                              <InitialsAvatar
                                name={customer.name}
                                tone={toneForName(customer.name)}
                              />
                              <div className="min-w-0">
                                <p className="truncate text-[13px] font-bold leading-5 text-foreground">
                                  {customer.name}
                                </p>
                                <p className="font-mono text-[11px] leading-4 text-muted-foreground">
                                  {customer.code}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className={cn(TD_CLASS, 'font-mono text-xs text-foreground/90')}>
                            {customer.phone ?? '—'}
                          </td>
                          <td className={TD_CLASS}>
                            <span className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2.5 py-1 text-[11px] font-semibold leading-none text-foreground/80">
                              <Car aria-hidden="true" className="h-3.5 w-3.5" />
                              {vehicleCount === null || vehicleCount === undefined
                                ? '…'
                                : `${vehicleCount} ${vehicleCount === 1 ? 'Vehicle' : 'Vehicles'}`}
                            </span>
                          </td>
                          <td className={TD_CLASS}>
                            <StatusBadge
                              status={customer.isActive ? 'ACTIVE' : 'INACTIVE'}
                              label={customer.isActive ? 'Active' : 'Inactive'}
                              tone={customer.isActive ? 'success' : 'danger'}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>

          <SectionCard icon={<Car />} title="Vehicle Registry" href="/admin/vehicles">
            {recentVehiclesQuery.isError ? (
              <TableError
                message={getErrorMessage(
                  recentVehiclesQuery.error.code,
                  recentVehiclesQuery.error.message
                )}
                onRetry={() => recentVehiclesQuery.refetch()}
              />
            ) : recentVehiclesQuery.isPending ? (
              <TableSkeleton rows={4} cols={5} />
            ) : (recentVehiclesQuery.data?.data.length ?? 0) === 0 ? (
              <p className="px-5 pb-5 text-sm text-muted-foreground">No vehicles registered yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-y border-border bg-table-head">
                      <th className={TH_CLASS}>Plate / Reg No</th>
                      <th className={TH_CLASS}>Vehicle Model &amp; Make</th>
                      <th className={TH_CLASS}>Owner Name</th>
                      <th className={TH_CLASS}>Type</th>
                      <th className={TH_CLASS}>Status / Last Service</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {recentVehiclesQuery.data?.data.map((vehicle) => {
                      const due = getVehicleServiceDueInfo(vehicle.nextServiceDueAt);
                      return (
                        <tr key={vehicle.id} className="transition-colors hover:bg-surface/80">
                          <td className={cn(TD_CLASS, 'font-mono text-xs font-medium')}>
                            {vehicle.plateNumber}
                          </td>
                          <td className={TD_CLASS}>
                            <p className="text-[13px] font-bold leading-5 text-foreground">
                              {vehicle.name}
                            </p>
                            <p className="text-[11px] leading-4 text-muted-foreground">
                              {`${vehicleTypeLabel(vehicle.type)} · ${vehicle.brand} ${vehicle.model}`}
                              {vehicle.modelYear ? ` · ${vehicle.modelYear}` : ''}
                            </p>
                          </td>
                          <td className={cn(TD_CLASS, 'text-[13px] font-medium')}>
                            {vehicle.customer.name}
                          </td>
                          <td className={TD_CLASS}>
                            <VehicleTypeChip type={vehicle.type} />
                          </td>
                          <td className={TD_CLASS}>
                            {due ? (
                              <StatusBadge status="DERIVED" label={due.label} tone={due.tone} />
                            ) : vehicle.lastServicedAt ? (
                              <span className="text-xs text-muted-foreground">
                                Last serviced{' '}
                                <BsDate date={vehicle.lastServicedAt} format="YYYY-MM-DD" />
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                No service record
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>

          <SectionCard icon={<Wrench />} title="Mechanic Team" href="/admin/mechanics">
            {dashboardQuery.isPending ? (
              <TableSkeleton rows={4} cols={5} />
            ) : (dashboard?.mechanics.length ?? 0) === 0 ? (
              <p className="px-5 pb-5 text-sm text-muted-foreground">No active mechanics yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-y border-border bg-table-head">
                      <th className={TH_CLASS}>Mechanic</th>
                      <th className={TH_CLASS}>Specialization / Bay</th>
                      <th className={TH_CLASS}>Active Jobs</th>
                      <th className={TH_CLASS}>Contact / Phone</th>
                      <th className={TH_CLASS}>Duty Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {dashboard?.mechanics.slice(0, MECHANIC_PREVIEW_LIMIT).map((mechanic) => {
                      const lookup = mechanicLookupById.get(mechanic.id);
                      const atCapacity = mechanic.currentJobs >= mechanic.maxConcurrentJobs;
                      return (
                        <tr key={mechanic.id} className="transition-colors hover:bg-surface/80">
                          <td className={TD_CLASS}>
                            <div className="flex items-center gap-3">
                              <InitialsAvatar name={mechanic.name} tone="brand" />
                              <div className="min-w-0">
                                <p className="truncate text-[13px] font-bold leading-5 text-foreground">
                                  {mechanic.name}
                                </p>
                                <p className="font-mono text-[11px] leading-4 text-muted-foreground">
                                  {mechanic.code}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className={TD_CLASS}>
                            <p className="text-[13px] font-medium leading-5 text-foreground">
                              {lookup?.specialization ?? '—'}
                            </p>
                            <p className="text-[11px] leading-4 text-muted-foreground">
                              {mechanic.bay ?? 'No bay assigned'}
                            </p>
                          </td>
                          <td className={TD_CLASS}>
                            <span
                              className={cn(
                                'inline-flex items-center whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-bold leading-none',
                                atCapacity
                                  ? 'bg-warning-soft text-warning-soft-foreground'
                                  : 'bg-info-soft text-info-soft-foreground'
                              )}
                            >
                              {mechanic.currentJobs} {mechanic.currentJobs === 1 ? 'Job' : 'Jobs'}
                              {atCapacity ? ' (Max)' : ''}
                            </span>
                          </td>
                          <td className={cn(TD_CLASS, 'font-mono text-xs text-foreground/90')}>
                            {lookup?.phone ?? '—'}
                          </td>
                          <td className={TD_CLASS}>
                            <StatusBadge
                              status={mechanic.status}
                              label={
                                mechanic.status === 'BUSY'
                                  ? 'Busy (In Bay)'
                                  : mechanic.status === 'OFF_DUTY'
                                    ? 'Off Duty'
                                    : 'Available'
                              }
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </>
      )}

      <ApprovalsModal open={approvalsOpen} onOpenChange={setApprovalsOpen} />
    </div>
  );
}
