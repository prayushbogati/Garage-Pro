'use client';

export const dynamic = 'force-dynamic';

import * as React from 'react';
import { Suspense } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import {
  CatalogFilters,
  type CatalogSortValue,
  type CatalogTypeFilter,
} from '@/features/catalog/components/catalog-filters';
import { CatalogGrid } from '@/features/catalog/components/catalog-grid';
import { useCatalog } from '@/features/catalog/api/hooks';
import type { CatalogItem } from '@/features/catalog/schemas/catalog';
import { RequestModal } from '@/features/service-requests/components/request-modal';
import { useVehicles } from '@/features/vehicles/api/hooks';
import { normaliseError, getErrorMessage } from '@/lib/api/errors';

const PAGE_SIZE = 8;
const PAGE_TITLE = 'Browse Products & Services';
const PAGE_DESCRIPTION =
  'Find genuine spare parts and workshop services, and instantly request them for your vehicle';

function parseType(value: string | null): CatalogTypeFilter {
  return value === 'PRODUCT' || value === 'SERVICE' ? value : 'all';
}

function parseSort(sort: string | null, order: string | null): CatalogSortValue {
  if (sort === 'name') return 'name-asc';
  if (sort === 'price' && order === 'desc') return 'price-desc';
  return 'price-asc';
}

function parsePage(value: string | null): number {
  const parsed = Number.parseInt(value ?? '1', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function parseLimit(value: string | null): number {
  const parsed = Number.parseInt(value ?? String(PAGE_SIZE), 10);
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 100 ? parsed : PAGE_SIZE;
}

function RequestServiceContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const search = searchParams.get('search') ?? '';
  const type = parseType(searchParams.get('type'));
  const sort = parseSort(searchParams.get('sort'), searchParams.get('order'));
  const page = parsePage(searchParams.get('page'));
  const limit = parseLimit(searchParams.get('limit'));

  const [requestOpen, setRequestOpen] = React.useState(false);
  const [selectedItem, setSelectedItem] = React.useState<CatalogItem | null>(null);

  function updateQuery(updates: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === '') {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    });
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  function handleSearchChange(value: string) {
    updateQuery({ search: value.trim() ? value : null, page: null });
  }

  function handleTypeChange(nextType: CatalogTypeFilter) {
    updateQuery({ type: nextType === 'all' ? null : nextType, page: null });
  }

  function handleSortChange(nextSort: CatalogSortValue) {
    if (nextSort === 'price-asc') {
      updateQuery({ sort: null, order: null, page: null });
    } else if (nextSort === 'price-desc') {
      updateQuery({ sort: 'price', order: 'desc', page: null });
    } else {
      updateQuery({ sort: 'name', order: 'asc', page: null });
    }
  }

  function handlePageChange(nextPage: number) {
    updateQuery({ page: nextPage <= 1 ? null : String(nextPage) });
  }

  function clearFilters() {
    updateQuery({ type: null, search: null, sort: null, order: null, page: null });
  }

  function openRequest(item: CatalogItem) {
    setSelectedItem(item);
    setRequestOpen(true);
  }

  const { data, isPending, isError, error, refetch } = useCatalog({
    page,
    limit,
    sort: sort === 'name-asc' ? 'name' : 'price',
    order: sort === 'price-desc' ? 'desc' : 'asc',
    ...(search.trim() ? { search } : {}),
    ...(type !== 'all' ? { type } : {}),
  });

  const { data: servicesData } = useCatalog({
    page: 1,
    limit: 100,
    sort: 'name',
    order: 'asc',
    type: 'SERVICE',
  });

  const { data: vehiclesData, isPending: vehiclesLoading } = useVehicles({
    page: 1,
    limit: 50,
    order: 'desc',
    status: 'all',
  });

  const items = data?.data ?? [];
  const meta = data?.meta;
  const services = servicesData?.data ?? [];
  const vehicles = vehiclesData?.data ?? [];
  const normalisedError = isError ? normaliseError(error) : null;

  return (
    <div className="space-y-5">
      <PageHeader title={PAGE_TITLE} description={PAGE_DESCRIPTION} />

      <CatalogFilters
        search={search}
        type={type}
        sort={sort}
        onSearchChange={handleSearchChange}
        onTypeChange={handleTypeChange}
        onSortChange={handleSortChange}
      />

      {isPending && <CatalogGrid items={[]} onItemSelect={() => {}} loading />}

      {!isPending && isError && normalisedError && (
        <div className="rounded-xl border border-border bg-card shadow-sm">
          <ErrorState
            title={
              normalisedError.status === 404 ? 'Catalog not found' : 'Could not load the catalog'
            }
            description={
              normalisedError.status === 404
                ? 'The catalog could not be found.'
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

      {!isPending && !isError && (
        <>
          <CatalogGrid
            items={items}
            onItemSelect={openRequest}
            emptyAction={
              <Button type="button" variant="outline" size="sm" onClick={clearFilters}>
                Clear Filters
              </Button>
            }
          />

          {meta && meta.total > 0 && (
            <Pagination
              page={page}
              pageSize={limit}
              total={meta.total}
              onPageChange={handlePageChange}
              itemLabel="items"
              className="!bg-card"
            />
          )}
        </>
      )}

      <RequestModal
        open={requestOpen}
        onOpenChange={(open) => {
          setRequestOpen(open);
          if (!open) setSelectedItem(null);
        }}
        vehicles={vehicles}
        vehiclesLoading={vehiclesLoading}
        services={services}
        initialItem={selectedItem}
      />
    </div>
  );
}

export default function RequestServicePage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <PageHeader title={PAGE_TITLE} description={PAGE_DESCRIPTION} />
          <CatalogGrid items={[]} onItemSelect={() => {}} loading />
        </div>
      }
    >
      <RequestServiceContent />
    </Suspense>
  );
}
