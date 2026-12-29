'use client';

import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Check, Clock3, Cpu, Plus, RefreshCw, SlidersHorizontal, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { FilterTabs } from '@/components/shared/filter-tabs';
import { MoneyText } from '@/components/shared/money-text';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { getErrorMessage } from '@/lib/api/errors';
import { cn } from '@/lib/utils';
import { useInventoryCount, useInventoryList } from '../api/hooks';
import type { InventoryItem, InventoryItemType } from '../schemas/inventory';
import { CatalogItemDialog } from './catalog-item-dialog';
import { StockDialog } from './stock-dialog';

const PAGE_SIZE = 8;

type InventoryTab = 'ALL' | InventoryItemType;

function isInventoryTab(value: string | null): value is InventoryTab {
  return value === 'ALL' || value === 'PRODUCT' || value === 'SERVICE';
}

function ProductStockPill({ item }: { item: InventoryItem }) {
  const status = item.stockStatus;

  if (status === 'IN_STOCK') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-success px-2.5 py-1 text-[10px] font-bold uppercase leading-none tracking-[0.03em] text-success-foreground">
        <Check aria-hidden="true" className="h-3 w-3" strokeWidth={3} />
        In Stock
      </span>
    );
  }

  if (status === 'LOW_STOCK') {
    return (
      <span className="inline-flex items-center rounded-full bg-warning px-2.5 py-1 text-[10px] font-bold uppercase leading-none tracking-[0.03em] text-warning-foreground">
        Low Stock{item.stockQty !== null ? ` (${item.stockQty})` : ''}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center rounded-full bg-destructive px-2.5 py-1 text-[10px] font-bold uppercase leading-none tracking-[0.03em] text-destructive-foreground">
      Out of Stock
    </span>
  );
}

function ServiceEstimatePill({ minutes }: { minutes: number | null }) {
  if (!minutes) return null;
  let label = `${minutes} Mins Est.`;
  if (minutes % 60 === 0) {
    const hours = minutes / 60;
    label = `${hours} Hour${hours === 1 ? '' : 's'} Est.`;
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-teal-soft/95 px-2.5 py-1 text-[10px] font-bold uppercase leading-none tracking-[0.03em] text-teal">
      <Clock3 aria-hidden="true" className="h-3 w-3" />
      {label}
    </span>
  );
}

function InventoryPlaceholder({ item }: { item: InventoryItem }) {
  const isProduct = item.type === 'PRODUCT';
  return (
    <div
      className={cn(
        'flex h-full w-full flex-col items-center justify-center gap-3 px-4',
        isProduct ? 'bg-warning-soft' : 'bg-teal-soft/70'
      )}
    >
      <span
        className={cn(
          'flex h-14 w-14 items-center justify-center rounded-full shadow-sm',
          isProduct ? 'bg-warning text-warning-foreground' : 'bg-teal text-white'
        )}
      >
        {isProduct ? (
          <Zap aria-hidden="true" className="h-7 w-7" strokeWidth={1.75} />
        ) : (
          <Cpu aria-hidden="true" className="h-7 w-7" strokeWidth={1.75} />
        )}
      </span>
      <span
        className={cn(
          'line-clamp-1 max-w-full text-center text-xs font-bold',
          isProduct ? 'text-warning-soft-foreground' : 'text-teal'
        )}
      >
        {item.name}
      </span>
    </div>
  );
}

function InventoryCard({
  item,
  onEdit,
  onManageStock,
}: {
  item: InventoryItem;
  onEdit: (item: InventoryItem) => void;
  onManageStock: (item: InventoryItem) => void;
}) {
  const isProduct = item.type === 'PRODUCT';
  const priceLabel = item.priceOnRequest
    ? 'Indicative Price'
    : isProduct
      ? 'Selling Rate'
      : 'Service Package';

  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-shadow hover:shadow-md">
      <div className="relative aspect-[16/11] w-full overflow-hidden bg-muted">
        {item.photoUrl ? (
          // Signed API URLs cannot be configured as Next.js remote image hosts.
          <img
            src={item.photoUrl}
            alt={item.name}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <InventoryPlaceholder item={item} />
        )}

        <div className="pointer-events-none absolute left-3 top-3 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-1.5">
          <span
            className={cn(
              'inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-bold uppercase leading-none tracking-[0.04em] text-white',
              isProduct ? 'bg-catalog-product' : 'bg-catalog-service'
            )}
          >
            {isProduct ? 'Product' : 'Service'}
          </span>
          {isProduct ? (
            <ProductStockPill item={item} />
          ) : (
            <ServiceEstimatePill minutes={item.estimatedMinutes} />
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 min-h-[2.5rem] text-[15px] font-bold leading-snug text-foreground">
          {item.name}
        </h3>
        <p className="mt-1.5 line-clamp-2 min-h-[2.5rem] text-xs leading-5 text-muted-foreground">
          {item.description}
        </p>

        <div className="my-3 h-px w-full bg-border" />

        <div className="mt-auto flex items-end justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase leading-none tracking-[0.06em] text-muted-foreground">
              {priceLabel}
            </div>
            {item.priceOnRequest ? (
              <div className="mt-1.5 max-w-[92px] text-[13px] font-bold leading-tight text-success">
                Price on request
              </div>
            ) : (
              <MoneyText
                amount={item.price}
                className="mt-1 block text-[15px] font-bold leading-tight text-foreground"
              />
            )}
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <Button
              type="button"
              variant="info"
              size="sm"
              onClick={() => onEdit(item)}
              className="h-8 rounded-lg px-3 text-xs font-semibold !shadow-none"
            >
              Edit details
            </Button>
            {isProduct && (
              <button
                type="button"
                onClick={() => onManageStock(item)}
                className="inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-[11px] font-semibold text-info transition-colors hover:text-info/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                <SlidersHorizontal aria-hidden="true" className="h-3 w-3" />
                Manage Stock
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

function InventoryGridSkeleton() {
  return (
    <div
      className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      aria-label="Loading inventory"
    >
      {[1, 2, 3, 4, 5, 6, 7, 8].map((entry) => (
        <div
          key={entry}
          className="overflow-hidden rounded-xl border border-border bg-card shadow-sm"
        >
          <div className="aspect-[16/11] w-full animate-pulse bg-muted" />
          <div className="space-y-3 p-4">
            <div className="h-4 w-5/6 animate-pulse rounded bg-muted" />
            <div className="h-3 w-full animate-pulse rounded bg-muted" />
            <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
            <div className="h-px w-full bg-border" />
            <div className="flex items-end justify-between gap-2">
              <div className="space-y-1.5">
                <div className="h-2.5 w-16 animate-pulse rounded bg-muted" />
                <div className="h-4 w-20 animate-pulse rounded bg-muted" />
              </div>
              <div className="h-8 w-20 animate-pulse rounded-lg bg-muted" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function AdminInventory() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const rawPage = Number(searchParams.get('page') ?? '1');
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const tabParam = searchParams.get('type');
  const activeTab: InventoryTab = isInventoryTab(tabParam) ? tabParam : 'ALL';

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<InventoryItem | null>(null);
  const [stockTarget, setStockTarget] = React.useState<{
    id: string;
    snapshot: InventoryItem;
  } | null>(null);

  const itemsQuery = useInventoryList({
    page,
    limit: PAGE_SIZE,
    sort: 'createdAt',
    order: 'desc',
    ...(activeTab === 'ALL' ? {} : { type: activeTab }),
  });
  const productCountQuery = useInventoryCount('PRODUCT');
  const serviceCountQuery = useInventoryCount('SERVICE');

  function updateParams(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === '') params.delete(key);
      else params.set(key, value);
    });
    const queryString = params.toString();
    router.replace(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false });
  }

  function handleTabChange(value: string) {
    const next: InventoryTab = isInventoryTab(value) ? value : 'ALL';
    updateParams({ type: next === 'ALL' ? null : next, page: null });
  }

  function handlePageChange(nextPage: number) {
    updateParams({ page: nextPage > 1 ? String(nextPage) : null });
  }

  function openAdd() {
    setEditingItem(null);
    setFormOpen(true);
  }

  function openEdit(item: InventoryItem) {
    setEditingItem(item);
    setFormOpen(true);
  }

  function openStock(item: InventoryItem) {
    setStockTarget({ id: item.id, snapshot: item });
  }

  const items = itemsQuery.data?.data ?? [];
  const meta = itemsQuery.data?.meta;
  const productCount = productCountQuery.data;
  const serviceCount = serviceCountQuery.data;
  const allCount =
    productCount !== undefined && serviceCount !== undefined
      ? productCount + serviceCount
      : undefined;

  // Keep the stock dialog summary in sync after refetches.
  const liveStockItem = stockTarget
    ? (items.find((entry) => entry.id === stockTarget.id) ?? stockTarget.snapshot)
    : null;

  const tabs = [
    { value: 'ALL', label: 'All', count: allCount },
    { value: 'PRODUCT', label: 'Products', count: productCount },
    { value: 'SERVICE', label: 'Services', count: serviceCount },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Manage Inventory"
        description="Manage products and services, add new products and services and edit them."
        action={
          <Button type="button" variant="info" onClick={openAdd} className="h-10 rounded-lg px-4">
            <Plus />
            Add Part/Service
          </Button>
        }
      />

      <FilterTabs
        tabs={tabs}
        active={activeTab}
        onChange={handleTabChange}
        variant="pill"
        className="rounded-xl"
      />

      {itemsQuery.isError ? (
        <div className="rounded-xl border border-border bg-card shadow-sm">
          <ErrorState
            title="Could not load inventory"
            description={getErrorMessage(itemsQuery.error.code, itemsQuery.error.message)}
            action={
              <Button variant="outline" size="sm" onClick={() => itemsQuery.refetch()}>
                <RefreshCw />
                Try Again
              </Button>
            }
          />
        </div>
      ) : itemsQuery.isPending ? (
        <InventoryGridSkeleton />
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-border bg-card shadow-sm">
          <EmptyState
            title={
              activeTab === 'ALL'
                ? 'No catalog items yet'
                : `No ${activeTab === 'PRODUCT' ? 'products' : 'services'} yet`
            }
            description="Add a spare part or workshop service package to start building the garage catalog."
            action={
              <Button type="button" variant="info" onClick={openAdd}>
                <Plus />
                Add Part/Service
              </Button>
            }
          />
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => (
            <InventoryCard key={item.id} item={item} onEdit={openEdit} onManageStock={openStock} />
          ))}
        </div>
      )}

      {!itemsQuery.isError && meta && meta.total > 0 && (
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          total={meta.total}
          itemLabel="items"
          onPageChange={handlePageChange}
        />
      )}

      <CatalogItemDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingItem(null);
        }}
        item={editingItem}
      />

      <StockDialog
        open={stockTarget !== null}
        onOpenChange={(open) => {
          if (!open) setStockTarget(null);
        }}
        item={liveStockItem}
      />
    </div>
  );
}
