'use client';

import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Eye, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { DataTable, type DataTableProps } from '@/components/shared/data-table';
import { ErrorState } from '@/components/shared/error-state';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { SearchInput } from '@/components/shared/search-input';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage, normaliseError } from '@/lib/api/errors';
import { useDeleteMechanic, useMechanics } from '../api/hooks';
import type { MechanicRow } from '../schemas/mechanic';
import { MechanicDetailDialog } from './mechanic-detail-dialog';
import { MechanicFormDialog } from './mechanic-form-dialog';

const PAGE_SIZE = 7;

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

export function AdminMechanics() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const rawPage = Number(searchParams.get('page') ?? '1');
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const search = searchParams.get('search') ?? '';

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingMechanic, setEditingMechanic] = React.useState<MechanicRow | null>(null);
  const [viewingMechanic, setViewingMechanic] = React.useState<MechanicRow | null>(null);
  const [removeMechanic, setRemoveMechanic] = React.useState<MechanicRow | null>(null);

  const mechanicsQuery = useMechanics({
    page,
    limit: PAGE_SIZE,
    status: 'active',
    search: search.trim() || undefined,
    sort: 'createdAt',
    order: 'desc',
  });
  const deleteMutation = useDeleteMechanic();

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

  function handlePageChange(nextPage: number) {
    updateParams({ page: nextPage > 1 ? String(nextPage) : null });
  }

  function openAdd() {
    setEditingMechanic(null);
    setFormOpen(true);
  }

  function openEdit(mechanic: MechanicRow) {
    setEditingMechanic(mechanic);
    setFormOpen(true);
  }

  function handleDelete() {
    if (!removeMechanic) return;
    const target = removeMechanic;
    deleteMutation.mutate(target.id, {
      onSuccess: () => {
        toast({
          title: 'Mechanic removed',
          description: `${target.name} no longer has portal access.`,
        });
      },
      onError: (err) => {
        const error = normaliseError(err);
        toast({
          title: 'Could not remove mechanic',
          description: getErrorMessage(error.code, error.message),
          variant: 'destructive',
        });
        void mechanicsQuery.refetch();
      },
    });
  }

  const columns: DataTableProps<MechanicRow>['columns'] = [
    {
      key: 'code',
      header: 'ID',
      render: (_value, row) => (
        <span className="inline-flex items-center rounded-md bg-info-soft px-2.5 py-1 font-mono text-[11px] font-bold leading-none text-info-soft-foreground">
          {row.code}
        </span>
      ),
    },
    {
      key: 'name',
      header: 'Name',
      render: (_value, row) => (
        <span className="text-[13px] font-bold leading-5 text-foreground">{row.name}</span>
      ),
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (_value, row) => (
        <span className="whitespace-nowrap font-mono text-xs text-foreground/90">
          {row.phone ?? '—'}
        </span>
      ),
    },
    {
      key: 'id',
      header: 'Actions',
      render: (_value, row) => (
        <div className="flex items-center gap-1.5">
          <RowActionButton label={`View ${row.name}`} onClick={() => setViewingMechanic(row)}>
            <Eye className="h-4 w-4" strokeWidth={1.75} />
          </RowActionButton>
          <RowActionButton label={`Edit ${row.name}`} onClick={() => openEdit(row)}>
            <Pencil className="h-4 w-4" strokeWidth={1.75} />
          </RowActionButton>
          <RowActionButton
            label={`Remove ${row.name}`}
            tone="danger"
            onClick={() => setRemoveMechanic(row)}
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
          </RowActionButton>
        </div>
      ),
    },
  ];

  const meta = mechanicsQuery.data?.meta;
  const mechanics = mechanicsQuery.data?.data ?? [];
  const hasSearch = Boolean(search.trim());

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <PageHeader title="Our Mechanics" description="Manage mechanic records." />
        <Button
          type="button"
          variant="info"
          onClick={openAdd}
          className="h-10 rounded-lg px-4 text-sm font-semibold shadow-sm"
        >
          <Plus />
          Add Mechanic
        </Button>
      </div>

      <section className="rounded-xl border border-border bg-card p-4 shadow-sm">
        <SearchInput
          value={search}
          onChange={handleSearchChange}
          placeholder="Search by name, contact, phone…"
          className="max-w-[430px]"
        />
      </section>

      {mechanicsQuery.isError ? (
        <div className="rounded-xl border border-border bg-card shadow-sm">
          <ErrorState
            title="Could not load mechanics"
            description={getErrorMessage(mechanicsQuery.error.code, mechanicsQuery.error.message)}
            action={
              <Button variant="outline" size="sm" onClick={() => mechanicsQuery.refetch()}>
                <RefreshCw />
                Try Again
              </Button>
            }
          />
        </div>
      ) : (
        <DataTable<MechanicRow>
          columns={columns}
          data={mechanics}
          loading={mechanicsQuery.isPending}
          rowKey={(row) => row.id}
          emptyTitle={hasSearch ? 'No matching mechanics' : 'No mechanics yet'}
          emptyDescription={
            hasSearch
              ? 'Try a different name, phone number, or email.'
              : 'Add a mechanic to start assigning workshop tasks.'
          }
          emptyAction={
            !hasSearch ? (
              <Button type="button" variant="info" onClick={openAdd}>
                <Plus />
                Add Mechanic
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
                itemLabel="mechanics"
              />
            ) : undefined
          }
        />
      )}

      <MechanicFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingMechanic(null);
        }}
        mechanic={editingMechanic}
      />

      <MechanicDetailDialog
        mechanic={viewingMechanic}
        onOpenChange={(open) => {
          if (!open) setViewingMechanic(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(removeMechanic)}
        onOpenChange={(open) => {
          if (!open) setRemoveMechanic(null);
        }}
        title="Remove Mechanic"
        description={
          removeMechanic
            ? `Remove ${removeMechanic.name} (${removeMechanic.code})? Their account will be suspended, active sessions revoked, and they will lose portal access.`
            : undefined
        }
        confirmLabel="Remove"
        destructive
        onConfirm={handleDelete}
      />
    </div>
  );
}
