'use client';

import * as React from 'react';
import { Check, Cpu, ShoppingCart, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/empty-state';
import { MoneyText } from '@/components/shared/money-text';
import { cn } from '@/lib/utils';
import type { CatalogItem } from '@/features/catalog/schemas/catalog';

interface CatalogGridProps {
  items: CatalogItem[];
  onItemSelect: (item: CatalogItem) => void;
  loading?: boolean;
  emptyAction?: React.ReactNode;
}

export function CatalogGrid({ items, onItemSelect, loading, emptyAction }: CatalogGridProps) {
  if (loading) {
    return <CatalogGridSkeleton />;
  }

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-card shadow-sm">
        <EmptyState
          title="No items found"
          description="Try a different search term or clear your filters to see all products and services."
          action={emptyAction}
        />
      </div>
    );
  }

  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {items.map((item) => (
        <CatalogCard key={item.id} item={item} onSelect={onItemSelect} />
      ))}
    </div>
  );
}

function CatalogCard({
  item,
  onSelect,
}: {
  item: CatalogItem;
  onSelect: (item: CatalogItem) => void;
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
          <CatalogPlaceholder item={item} />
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

          <Button
            type="button"
            variant="info"
            size="sm"
            onClick={() => onSelect(item)}
            className="h-8 shrink-0 rounded-lg px-3 text-xs font-semibold !shadow-none"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            Request
          </Button>
        </div>
      </div>
    </article>
  );
}

function CatalogPlaceholder({ item }: { item: CatalogItem }) {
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

function ProductStockPill({ item }: { item: CatalogItem }) {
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

  if (status === 'OUT_OF_STOCK') {
    return (
      <span className="inline-flex items-center rounded-full bg-destructive px-2.5 py-1 text-[10px] font-bold uppercase leading-none tracking-[0.03em] text-destructive-foreground">
        Out of Stock
      </span>
    );
  }

  return null;
}

function ServiceEstimatePill({ minutes }: { minutes: number | null }) {
  if (!minutes) return null;

  let label = `${minutes} Mins Est.`;
  if (minutes % 60 === 0) {
    const hours = minutes / 60;
    label = `${hours} Hour${hours === 1 ? '' : 's'} Est.`;
  }

  return (
    <span className="inline-flex items-center rounded-full bg-teal-soft/95 px-2.5 py-1 text-[10px] font-bold uppercase leading-none tracking-[0.03em] text-teal">
      {label}
    </span>
  );
}

function CatalogGridSkeleton() {
  return (
    <div
      className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      aria-label="Loading catalog"
    >
      {[1, 2, 3, 4, 5, 6, 7, 8].map((item) => (
        <div
          key={item}
          className="overflow-hidden rounded-xl border border-border bg-card shadow-sm"
        >
          <div className="aspect-[16/11] w-full animate-pulse bg-muted" />
          <div className="space-y-3 p-4">
            <div className="space-y-1.5">
              <div className="h-4 w-5/6 animate-pulse rounded bg-muted" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
            </div>
            <div className="space-y-1.5">
              <div className="h-3 w-full animate-pulse rounded bg-muted" />
              <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
            </div>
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
