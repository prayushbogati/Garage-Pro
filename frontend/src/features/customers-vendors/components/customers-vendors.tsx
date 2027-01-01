'use client';

import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Eye, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BsDate } from '@/components/shared/bs-date';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { DataTable, type DataTableProps } from '@/components/shared/data-table';
import { ErrorState } from '@/components/shared/error-state';
import { FilterTabs } from '@/components/shared/filter-tabs';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { SearchInput } from '@/components/shared/search-input';
import { StatusBadge } from '@/components/shared/status-badge';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage, normaliseError } from '@/lib/api/errors';
import { useCustomers, useDeleteCustomer, useDeleteVendor, useVendors } from '../api/hooks';
import { customerKindLabel, type CustomerRow } from '../schemas/customer';
import type { VendorRow } from '../schemas/vendor';
import { CustomerDetailDialog } from './customer-detail-dialog';
import { CustomerFormDialog } from './customer-form-dialog';
import { VendorFormDialog } from './vendor-form-dialog';

const PAGE_SIZE = 5;

type TabValue = 'customers' | 'vendors';

function formatCustomerAddress(city: string | null, address: string | null): string {
  return [city, address].filter(Boolean).join(' – ') || '—';
}

function RowActionButton({
  label,
  onClick,
  tone = 'default',
  children,
}: {
  label: string;
  onClick: () => void;
  tone?: 'default' | 'danger';
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={
        tone === 'danger'
          ? 'inline-flex h-8 w-8 items-center justify-center rounded-lg text-destructive transition-colors hover:bg-danger-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40'
          : 'inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40'
      }
    >
      {children}
    </button>
  );
}

export function CustomersVendors() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const tab: TabValue = searchParams.get('tab') === 'vendors' ? 'vendors' : 'customers';
  const rawPage = Number(searchParams.get('page') ?? '1');
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const search = searchParams.get('search') ?? '';

  const [customerFormOpen, setCustomerFormOpen] = React.useState(false);
  const [editingCustomer, setEditingCustomer] = React.useState<CustomerRow | null>(null);
  const [viewingCustomer, setViewingCustomer] = React.useState<CustomerRow | null>(null);
  const [removeCustomer, setRemoveCustomer] = React.useState<CustomerRow | null>(null);

  const [vendorFormOpen, setVendorFormOpen] = React.useState(false);
  const [editingVendor, setEditingVendor] = React.useState<VendorRow | null>(null);
  const [removeVendor, setRemoveVendor] = React.useState<VendorRow | null>(null);

  const customersQuery = useCustomers(
    {
      page,
      limit: PAGE_SIZE,
      search: search.trim() || undefined,
      sort: 'createdAt',
      order: 'desc',
    },
    tab === 'customers'
  );
  const vendorsQuery = useVendors(
    {
      page,
      limit: PAGE_SIZE,
      search: search.trim() || undefined,
      sort: 'createdAt',
      order: 'desc',
    },
    tab === 'vendors'
  );
  const customersCountQuery = useCustomers({ page: 1, limit: 1 });
  const vendorsCountQuery = useVendors({ page: 1, limit: 1 });

  const deleteCustomerMutation = useDeleteCustomer();
  const deleteVendorMutation = useDeleteVendor();

  function updateParams(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === '') params.delete(key);
      else params.set(key, value);
    });
    const queryString = params.toString();
    router.replace(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false });
  }

  function handleTabChange(next: string) {
    updateParams({ tab: next === 'vendors' ? 'vendors' : null, page: null });
  }

  function handleSearchChange(value: string) {
    updateParams({ search: value.trim() || null, page: null });
  }

  function handlePageChange(nextPage: number) {
    updateParams({ page: nextPage > 1 ? String(nextPage) : null });
  }

  const customerTotal = customersCountQuery.data?.meta.total;
  const vendorTotal = vendorsCountQuery.data?.meta.total;

  function openAddCustomer() {
    setEditingCustomer(null);
    setCustomerFormOpen(true);
  }

  function openEditCustomer(customer: CustomerRow) {
    setEditingCustomer(customer);
    setCustomerFormOpen(true);
  }

  function openAddVendor() {
    setEditingVendor(null);
    setVendorFormOpen(true);
  }

  function openEditVendor(vendor: VendorRow) {
    setEditingVendor(vendor);
    setVendorFormOpen(true);
  }

  function handleDeleteCustomer() {
    if (!removeCustomer) return;
    const target = removeCustomer;
    deleteCustomerMutation.mutate(target.id, {
      onSuccess: () => {
        toast({
          title: 'Customer removed',
          description: `${target.name} has been removed from active records.`,
        });
      },
      onError: (err) => {
        const error = normaliseError(err);
        toast({
          title: 'Could not remove customer',
          description: getErrorMessage(error.code, error.message),
          variant: 'destructive',
        });
        void customersQuery.refetch();
      },
    });
  }

  function handleDeleteVendor() {
    if (!removeVendor) return;
    const target = removeVendor;
    deleteVendorMutation.mutate(target.id, {
      onSuccess: () => {
        toast({
          title: 'Vendor removed',
          description: `${target.name} has been removed from active records.`,
        });
      },
      onError: (err) => {
        const error = normaliseError(err);
        toast({
          title: 'Could not remove vendor',
          description: getErrorMessage(error.code, error.message),
          variant: 'destructive',
        });
        void vendorsQuery.refetch();
      },
    });
  }

  const customerColumns: DataTableProps<CustomerRow>['columns'] = [
    {
      key: 'code',
      header: 'Customer Code',
      render: (_value, row) => (
        <span className="font-mono text-xs font-medium text-foreground">{row.code}</span>
      ),
    },
    {
      key: 'name',
      header: 'Name',
      render: (_value, row) => (
        <div className="min-w-0">
          <p className="text-[13px] font-bold leading-5 text-foreground">{row.name}</p>
          <p className="text-[11px] leading-4 text-muted-foreground">
            {customerKindLabel(row.kind)}
          </p>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (_value, row) => (
        <span className="whitespace-nowrap font-mono text-xs text-foreground/90">{row.phone}</span>
      ),
    },
    {
      key: 'primaryVehicle',
      header: 'Vehicle',
      render: (_value, row) =>
        row.primaryVehicle ? (
          <div className="min-w-0">
            <p className="text-[13px] leading-5 text-foreground">{row.primaryVehicle.name}</p>
            <p className="font-mono text-[11px] leading-4 text-muted-foreground">
              {row.primaryVehicle.plateNumber}
            </p>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      key: 'address',
      header: 'Address',
      render: (_value, row) => (
        <span className="text-[13px] text-foreground/90">
          {formatCustomerAddress(row.city, row.address)}
        </span>
      ),
    },
    {
      key: 'joinedAt',
      header: 'Joined Date',
      render: (_value, row) => (
        <BsDate
          date={row.joinedAt}
          format="YYYY-MM-DD"
          className="whitespace-nowrap font-mono text-xs"
        />
      ),
    },
    {
      key: 'isActive',
      header: 'Status',
      render: (_value, row) => (
        <StatusBadge
          status={row.isActive ? 'ACTIVE' : 'INACTIVE'}
          label={row.isActive ? 'Active' : 'Inactive'}
          tone={row.isActive ? 'success' : 'danger'}
        />
      ),
    },
    {
      key: 'id',
      header: 'Actions',
      render: (_value, row) => (
        <div className="flex items-center gap-0.5">
          <RowActionButton label={`View ${row.name}`} onClick={() => setViewingCustomer(row)}>
            <Eye className="h-4 w-4" strokeWidth={1.75} />
          </RowActionButton>
          <RowActionButton label={`Edit ${row.name}`} onClick={() => openEditCustomer(row)}>
            <Pencil className="h-4 w-4" strokeWidth={1.75} />
          </RowActionButton>
          <RowActionButton
            label={`Remove ${row.name}`}
            tone="danger"
            onClick={() => setRemoveCustomer(row)}
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
          </RowActionButton>
        </div>
      ),
    },
  ];

  const vendorColumns: DataTableProps<VendorRow>['columns'] = [
    {
      key: 'name',
      header: 'Vendor Name',
      render: (_value, row) => (
        <span className="text-[13px] font-bold leading-5 text-foreground">{row.name}</span>
      ),
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (_value, row) => (
        <span className="whitespace-nowrap font-mono text-xs text-foreground/90">{row.phone}</span>
      ),
    },
    {
      key: 'address',
      header: 'Address',
      render: (_value, row) => (
        <span className="text-[13px] text-foreground/90">{row.address}</span>
      ),
    },
    {
      key: 'createdAt',
      header: 'Added Date',
      render: (_value, row) => (
        <BsDate
          date={row.createdAt}
          format="YYYY-MM-DD"
          className="whitespace-nowrap font-mono text-xs"
        />
      ),
    },
    {
      key: 'isActive',
      header: 'Status',
      render: (_value, row) => (
        <StatusBadge
          status={row.isActive ? 'ACTIVE' : 'INACTIVE'}
          label={row.isActive ? 'Active' : 'Inactive'}
          tone={row.isActive ? 'success' : 'danger'}
        />
      ),
    },
    {
      key: 'id',
      header: 'Actions',
      render: (_value, row) => (
        <div className="flex items-center gap-0.5">
          <RowActionButton label={`Edit ${row.name}`} onClick={() => openEditVendor(row)}>
            <Pencil className="h-4 w-4" strokeWidth={1.75} />
          </RowActionButton>
          <RowActionButton
            label={`Remove ${row.name}`}
            tone="danger"
            onClick={() => setRemoveVendor(row)}
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
          </RowActionButton>
        </div>
      ),
    },
  ];

  const activeQuery = tab === 'customers' ? customersQuery : vendorsQuery;
  const errorMessage = activeQuery.isError
    ? getErrorMessage(activeQuery.error.code, activeQuery.error.message)
    : '';

  const customers = customersQuery.data?.data ?? [];
  const vendors = vendorsQuery.data?.data ?? [];
  const customerMeta = customersQuery.data?.meta;
  const vendorMeta = vendorsQuery.data?.meta;
  const hasSearch = Boolean(search.trim());

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <PageHeader title="Customers & Vendors" description="Manage client and supplier records." />
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="info"
            onClick={openAddCustomer}
            className="h-10 rounded-lg px-4 text-sm font-semibold shadow-sm"
          >
            <Plus />
            Add Customer
          </Button>
          <Button
            type="button"
            variant="success"
            onClick={openAddVendor}
            className="h-10 rounded-lg px-4 text-sm font-semibold shadow-sm"
          >
            <Plus />
            Add Vendor
          </Button>
        </div>
      </div>

      <section className="rounded-xl border border-border bg-card p-4 shadow-sm">
        <FilterTabs
          variant="segmented"
          active={tab}
          onChange={handleTabChange}
          tabs={[
            {
              value: 'customers',
              label: customerTotal !== undefined ? `Customers (${customerTotal})` : 'Customers',
            },
            {
              value: 'vendors',
              label: vendorTotal !== undefined ? `Vendors (${vendorTotal})` : 'Vendors',
            },
          ]}
        />
        <SearchInput
          value={search}
          onChange={handleSearchChange}
          placeholder={
            tab === 'customers'
              ? 'Search by name, contact, phone…'
              : 'Search vendors by name or phone…'
          }
          className="mt-3 max-w-[430px]"
        />
      </section>

      {activeQuery.isError ? (
        <div className="rounded-xl border border-border bg-card shadow-sm">
          <ErrorState
            title={tab === 'customers' ? 'Could not load customers' : 'Could not load vendors'}
            description={errorMessage}
            action={
              <Button variant="outline" size="sm" onClick={() => activeQuery.refetch()}>
                <RefreshCw />
                Try Again
              </Button>
            }
          />
        </div>
      ) : tab === 'customers' ? (
        <DataTable<CustomerRow>
          columns={customerColumns}
          data={customers}
          loading={customersQuery.isPending}
          rowKey={(row) => row.id}
          emptyTitle={hasSearch ? 'No matching customers' : 'No customers yet'}
          emptyDescription={
            hasSearch
              ? 'Try a different name, phone number, or customer code.'
              : 'Add a customer to start tracking vehicles and service billing.'
          }
          emptyAction={
            !hasSearch ? (
              <Button type="button" variant="info" onClick={openAddCustomer}>
                <Plus />
                Add Customer
              </Button>
            ) : undefined
          }
          footer={
            customerMeta && customerMeta.total > 0 ? (
              <Pagination
                embedded
                page={customerMeta.page}
                pageSize={PAGE_SIZE}
                total={customerMeta.total}
                onPageChange={handlePageChange}
                itemLabel="customers"
              />
            ) : undefined
          }
        />
      ) : (
        <DataTable<VendorRow>
          columns={vendorColumns}
          data={vendors}
          loading={vendorsQuery.isPending}
          rowKey={(row) => row.id}
          emptyTitle={hasSearch ? 'No matching vendors' : 'No vendors yet'}
          emptyDescription={
            hasSearch
              ? 'Try a different vendor name or phone number.'
              : 'Add a spare parts supplier to track procurement contacts.'
          }
          emptyAction={
            !hasSearch ? (
              <Button type="button" variant="success" onClick={openAddVendor}>
                <Plus />
                Add Vendor
              </Button>
            ) : undefined
          }
          footer={
            vendorMeta && vendorMeta.total > 0 ? (
              <Pagination
                embedded
                page={vendorMeta.page}
                pageSize={PAGE_SIZE}
                total={vendorMeta.total}
                onPageChange={handlePageChange}
                itemLabel="vendors"
              />
            ) : undefined
          }
        />
      )}

      <CustomerFormDialog
        open={customerFormOpen}
        onOpenChange={(open) => {
          setCustomerFormOpen(open);
          if (!open) setEditingCustomer(null);
        }}
        customer={editingCustomer}
      />

      <VendorFormDialog
        open={vendorFormOpen}
        onOpenChange={(open) => {
          setVendorFormOpen(open);
          if (!open) setEditingVendor(null);
        }}
        vendor={editingVendor}
      />

      <CustomerDetailDialog
        customer={viewingCustomer}
        onOpenChange={(open) => {
          if (!open) setViewingCustomer(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(removeCustomer)}
        onOpenChange={(open) => {
          if (!open) setRemoveCustomer(null);
        }}
        title="Remove Customer"
        description={
          removeCustomer
            ? `Remove ${removeCustomer.name} (${removeCustomer.code})? Their account will be suspended, active sessions revoked, and they will lose portal access.`
            : undefined
        }
        confirmLabel="Remove"
        destructive
        onConfirm={handleDeleteCustomer}
      />

      <ConfirmDialog
        open={Boolean(removeVendor)}
        onOpenChange={(open) => {
          if (!open) setRemoveVendor(null);
        }}
        title="Remove Vendor"
        description={
          removeVendor
            ? `Remove ${removeVendor.name}? Their record will be deactivated and hidden from active lists.`
            : undefined
        }
        confirmLabel="Remove"
        destructive
        onConfirm={handleDeleteVendor}
      />
    </div>
  );
}
