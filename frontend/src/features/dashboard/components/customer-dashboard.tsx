'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  Car,
  ClipboardList,
  CreditCard,
  History,
  RefreshCw,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/shared/error-state';
import { Pagination } from '@/components/shared/pagination';
import {
  ServiceRequestTable,
  type ServiceRequestTableRow,
} from '@/components/shared/service-request-table';
import { useCurrentUser } from '@/features/auth/api/use-current-user';
import { useDashboardRequests, useDashboardVehicles } from '@/features/dashboard/api/hooks';
import { getErrorMessage } from '@/lib/api/errors';

const PAGE_SIZE = 5;

interface ShortcutCard {
  title: string;
  description: string;
  linkLabel: string;
  href: string;
  icon: LucideIcon;
  iconClassName: string;
}

const PORTAL_SHORTCUTS: ShortcutCard[] = [
  {
    title: 'Request Service',
    description: 'Explore genuine spare parts, tyres, oil brands, and workshop labor packages.',
    linkLabel: 'Request Service',
    href: '/customer/request-service',
    icon: ClipboardList,
    iconClassName: 'bg-teal-soft text-teal',
  },
  {
    title: 'Register Vehicle',
    description: 'Register your vehicles setting up their details.',
    linkLabel: 'My Vehicles',
    href: '/customer/vehicles',
    icon: Car,
    iconClassName: 'bg-info-soft text-info-soft-foreground',
  },
  {
    title: 'View Service History',
    description: 'Download completed job cards, service logs, and parts replacement records.',
    linkLabel: 'Past Records',
    href: '/customer/service-details',
    icon: History,
    iconClassName: 'bg-info-soft text-info-soft-foreground',
  },
  {
    title: 'View Invoices & Pay',
    description: 'Settle dues via eSewa, Fonepay QR, or direct bank payment slips.',
    linkLabel: 'Billing Center',
    href: '/customer/invoices',
    icon: CreditCard,
    iconClassName: 'bg-info-soft text-info-soft-foreground',
  },
];

export function CustomerDashboard() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const rawPage = Number(searchParams.get('page') ?? '1');
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

  const { data: currentUser } = useCurrentUser();
  const requestsQuery = useDashboardRequests({ page, limit: PAGE_SIZE });
  const vehiclesQuery = useDashboardVehicles();

  const vehicleTypes = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const vehicle of vehiclesQuery.data?.data ?? []) {
      map.set(vehicle.id, vehicle.type);
    }
    return map;
  }, [vehiclesQuery.data]);

  const rows: ServiceRequestTableRow[] = React.useMemo(() => {
    return (requestsQuery.data?.data ?? []).map((request) => ({
      id: request.id,
      code: request.code,
      title: request.title,
      status: request.status,
      displayStatus: request.displayStatus,
      requestedAt: request.requestedAt,
      completedAt: request.completedAt,
      vehicle: request.vehicle
        ? {
            id: request.vehicle.id,
            code: request.vehicle.code,
            name: request.vehicle.name,
            type: vehicleTypes.get(request.vehicle.id) ?? null,
          }
        : null,
      mechanic: request.mechanic ? { name: request.mechanic.name } : null,
    }));
  }, [requestsQuery.data, vehicleTypes]);

  const meta = requestsQuery.data?.meta;
  const firstName = currentUser?.fullName?.trim().split(/\s+/)[0];

  function handlePageChange(nextPage: number) {
    const params = new URLSearchParams(searchParams.toString());
    if (nextPage <= 1) {
      params.delete('page');
    } else {
      params.set('page', String(nextPage));
    }
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-[26px] font-bold leading-tight tracking-[-0.02em] text-foreground lg:text-[30px]">
          Welcome back{firstName ? `, ${firstName}` : ''} 👋
        </h1>
        <p className="text-sm leading-6 text-muted-foreground">
          Here&apos;s what&apos;s happening with your vehicles and service bookings today.
        </p>
      </div>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-[-0.01em] text-foreground lg:text-[22px]">
          Portal Shortcuts
        </h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {PORTAL_SHORTCUTS.map((shortcut) => {
            const Icon = shortcut.icon;
            return (
              <div
                key={shortcut.title}
                className="flex flex-col rounded-xl border border-border bg-card p-5 shadow-sm"
              >
                <div
                  className={`mb-5 flex h-11 w-11 items-center justify-center rounded-xl [&_svg]:h-5 [&_svg]:w-5 ${shortcut.iconClassName}`}
                >
                  <Icon aria-hidden="true" strokeWidth={1.75} />
                </div>
                <h3 className="text-[16px] font-bold leading-snug text-foreground">
                  {shortcut.title}
                </h3>
                <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                  {shortcut.description}
                </p>
                <Link
                  href={shortcut.href}
                  className="mt-5 inline-flex items-center gap-1.5 self-start text-xs font-semibold text-teal transition-colors hover:text-teal/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-2"
                >
                  {shortcut.linkLabel}
                  <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-[-0.01em] text-foreground lg:text-[22px]">
          My Service requests
        </h2>

        {requestsQuery.isError ? (
          <div className="rounded-xl border border-border bg-card shadow-sm">
            <ErrorState
              title="Could not load your service requests"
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
          <ServiceRequestTable
            rows={rows}
            loading={requestsQuery.isPending}
            showUserId
            userCode={currentUser?.code}
            emptyTitle="No service requests yet"
            emptyDescription="Request a service from the catalog to see it tracked here."
            emptyAction={
              <Button asChild variant="info" size="sm">
                <Link href="/customer/request-service">Request Service</Link>
              </Button>
            }
            footer={
              meta && meta.total > 0 ? (
                <Pagination
                  embedded
                  page={page}
                  pageSize={PAGE_SIZE}
                  total={meta.total}
                  itemLabel="service requests"
                  onPageChange={handlePageChange}
                />
              ) : undefined
            }
          />
        )}
      </section>
    </div>
  );
}
