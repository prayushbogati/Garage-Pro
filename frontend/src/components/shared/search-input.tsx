'use client';

import * as React from 'react';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  /** Debounce delay in milliseconds (defaults to 300 ms). */
  debounceMs?: number;
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search',
  disabled,
  className,
  debounceMs = 300,
}: SearchInputProps) {
  const [inputValue, setInputValue] = React.useState(value);
  const onChangeRef = React.useRef(onChange);
  onChangeRef.current = onChange;

  React.useEffect(() => {
    setInputValue(value);
  }, [value]);

  React.useEffect(() => {
    if (inputValue === value) return;
    const timer = setTimeout(() => onChangeRef.current(inputValue), debounceMs);
    return () => clearTimeout(timer);
  }, [inputValue, value, debounceMs]);

  return (
    <div className={cn('relative', className)}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
      />
      <input
        type="search"
        placeholder={placeholder}
        value={inputValue}
        onChange={(event) => setInputValue(event.target.value)}
        disabled={disabled}
        className="h-10 w-full rounded-lg border border-input bg-background pl-10 pr-3.5 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground/70 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-50"
      />
    </div>
  );
}
