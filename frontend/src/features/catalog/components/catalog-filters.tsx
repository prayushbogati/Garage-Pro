'use client';

import * as React from 'react';
import { FilterTabs } from '@/components/shared/filter-tabs';
import { SearchInput } from '@/components/shared/search-input';
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select';

export type CatalogTypeFilter = 'all' | 'PRODUCT' | 'SERVICE';
export type CatalogSortValue = 'price-asc' | 'price-desc' | 'name-asc';

const TYPE_TABS = [
  { value: 'all', label: 'All' },
  { value: 'PRODUCT', label: 'Products' },
  { value: 'SERVICE', label: 'Services' },
];

interface CatalogFiltersProps {
  search: string;
  type: CatalogTypeFilter;
  sort: CatalogSortValue;
  onSearchChange: (value: string) => void;
  onTypeChange: (value: CatalogTypeFilter) => void;
  onSortChange: (value: CatalogSortValue) => void;
  disabled?: boolean;
}

export function CatalogFilters({
  search,
  type,
  sort,
  onSearchChange,
  onTypeChange,
  onSortChange,
  disabled,
}: CatalogFiltersProps) {
  return (
    <section className="rounded-xl border border-border bg-card px-4 py-4 shadow-sm sm:px-5">
      <FilterTabs
        tabs={TYPE_TABS}
        active={type}
        onChange={(value) => onTypeChange(value as CatalogTypeFilter)}
        variant="pill"
      />

      <div className="my-4 h-px w-full bg-border" />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchInput
          value={search}
          onChange={onSearchChange}
          placeholder="Search by name..."
          disabled={disabled}
          className="w-full sm:max-w-[320px]"
        />

        <Select
          value={sort}
          onValueChange={(value) => onSortChange(value as CatalogSortValue)}
          disabled={disabled}
        >
          <SelectTrigger
            aria-label="Sort catalog items"
            className="h-10 w-full rounded-lg border-input bg-background px-3.5 text-xs font-medium shadow-sm sm:w-[168px]"
          >
            <span className="truncate">
              {sort === 'price-asc'
                ? 'Sort by: Price'
                : sort === 'price-desc'
                  ? 'Price: High → Low'
                  : 'Name: A → Z'}
            </span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="price-asc">Price: Low → High</SelectItem>
            <SelectItem value="price-desc">Price: High → Low</SelectItem>
            <SelectItem value="name-asc">Name: A → Z</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </section>
  );
}
