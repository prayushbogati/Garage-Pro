'use client';

import * as React from 'react';
import { Image as ImageIcon, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_SIZE_MB = 5;

export interface ImageUploadProps {
  /** Newly selected file (not yet uploaded). */
  value?: File | null;
  /** Existing server image URL shown when no new file is selected. */
  existingUrl?: string | null;
  onChange: (file: File | null) => void;
  label?: string;
  required?: boolean;
  helperText?: string;
  disabled?: boolean;
  error?: string;
  className?: string;
}

export function ImageUpload({
  value = null,
  existingUrl = null,
  onChange,
  label,
  required,
  helperText = 'PNG, JPG or WEBP up to 5MB',
  disabled,
  error,
  className,
}: ImageUploadProps) {
  const inputId = React.useId();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(existingUrl);
  const [localError, setLocalError] = React.useState<string | null>(null);
  const [dragActive, setDragActive] = React.useState(false);

  React.useEffect(() => {
    if (!value) {
      setPreviewUrl(existingUrl);
      return;
    }

    const url = URL.createObjectURL(value);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [value, existingUrl]);

  function handleFile(file: File | undefined) {
    if (!file) return;

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setLocalError('Only PNG, JPG, or WEBP images are allowed.');
      return;
    }
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      setLocalError(`Image must be ${MAX_SIZE_MB} MB or smaller.`);
      return;
    }

    setLocalError(null);
    onChange(file);
  }

  const displayError = localError ?? error;
  const hasValue = Boolean(previewUrl);

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {label && (
        <Label
          htmlFor={inputId}
          className="text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground"
        >
          {label}
          {required && <span className="ml-1 text-primary">*</span>}
        </Label>
      )}

      <div
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setDragActive(true);
        }}
        onDragLeave={(event) => {
          event.preventDefault();
          setDragActive(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragActive(false);
          if (disabled) return;
          handleFile(event.dataTransfer.files?.[0]);
        }}
        className={cn(
          'relative overflow-hidden rounded-xl border-2 border-dashed bg-secondary/20 transition-colors',
          dragActive ? 'border-info bg-info-soft/40' : 'border-border',
          displayError && 'border-destructive',
          disabled && 'opacity-60'
        )}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={ACCEPTED_TYPES.join(',')}
          onChange={(event) => {
            handleFile(event.target.files?.[0]);
            event.target.value = '';
          }}
          disabled={disabled}
          className="sr-only"
        />

        {hasValue ? (
          <div className="relative h-[148px] w-full">
            {/* Blob URLs and signed API URLs cannot use next/image without remote config. */}
            <img
              src={previewUrl ?? ''}
              alt="Vehicle photo preview"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-end gap-2 bg-foreground/55 px-3 py-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => inputRef.current?.click()}
                disabled={disabled}
                className="h-8 bg-background/95 text-xs text-foreground hover:bg-background"
              >
                Change photo
              </Button>
              {value && (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setLocalError(null);
                    onChange(null);
                  }}
                  disabled={disabled}
                  className="h-8 bg-background/95 px-2.5 text-xs text-foreground hover:bg-background"
                >
                  <X className="h-3.5 w-3.5" />
                  Remove
                </Button>
              )}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={disabled}
            className="flex min-h-[128px] w-full flex-col items-center justify-center gap-2 px-4 py-5 text-center transition-colors hover:bg-info-soft/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/40 disabled:cursor-not-allowed"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-info-soft text-info-soft-foreground">
              <ImageIcon aria-hidden="true" className="h-5 w-5" strokeWidth={1.75} />
            </span>
            <span className="text-sm text-muted-foreground">
              <span className="font-medium text-info">Click to upload image</span> or drag and drop
            </span>
            <span className="text-xs text-muted-foreground">{helperText}</span>
          </button>
        )}
      </div>

      {displayError && (
        <p role="alert" className="text-xs leading-4 text-destructive">
          {displayError}
        </p>
      )}
    </div>
  );
}
