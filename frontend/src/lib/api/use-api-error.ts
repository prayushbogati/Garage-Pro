'use client';

import { useCallback } from 'react';
import { normaliseError, type NormalisedError, type ErrorAction } from './errors';

/**
 * Hook that normalises any error (fetch, openapi-fetch, or thrown) into a
 * NormalisedError with an action hint (toast | form-field | redirect | inline | none).
 * Components call this hook to decide how to surface errors to the user.
 */
export function useApiError() {
  const normalise = useCallback((error: unknown): NormalisedError => {
    return normaliseError(error);
  }, []);

  return { normalise };
}

export type { NormalisedError, ErrorAction };
