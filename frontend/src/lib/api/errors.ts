import type { ErrorCode } from './schema';

export interface ApiError {
  status: number;
  code: ErrorCode | string;
  message: string;
  details?: Array<{ field: string; code: string; message: string }>;
  requestId?: string;
}

export type ErrorAction = 'toast' | 'form-field' | 'redirect' | 'inline' | 'none';

export interface NormalisedError extends ApiError {
  action: ErrorAction;
}

function isNormalisedError(error: unknown): error is NormalisedError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    'code' in error &&
    'message' in error &&
    'action' in error
  );
}

export function normaliseError(error: unknown): NormalisedError {
  // Hooks throw already-normalised errors; preserve their status/code/details on re-normalisation.
  if (isNormalisedError(error)) {
    return error;
  }

  const base = normaliseErrorBase(error);
  return {
    ...base,
    action: decideAction(base),
  };
}

function normaliseErrorBase(error: unknown): ApiError {
  if (error && typeof error === 'object' && 'status' in error) {
    const e = error as { status?: number; data?: unknown };
    const body = (e.data ?? e) as
      | { error?: { code?: string; message?: string; details?: unknown; requestId?: string } }
      | undefined;
    return {
      status: e.status ?? 500,
      code: body?.error?.code ?? 'INTERNAL_ERROR',
      message: body?.error?.message ?? 'An unexpected error occurred',
      details: Array.isArray(body?.error?.details) ? body.error.details : undefined,
      requestId: body?.error?.requestId,
    };
  }
  return {
    status: 500,
    code: 'INTERNAL_ERROR',
    message: 'An unexpected error occurred',
  };
}

function decideAction(error: ApiError): ErrorAction {
  // 422 validation errors → map details to form fields
  if (error.status === 422 && error.code === 'VALIDATION_FAILED') {
    return 'form-field';
  }
  // 401 TOKEN_EXPIRED → handled silently by proxy
  if (error.status === 401 && error.code === 'TOKEN_EXPIRED') {
    return 'none';
  }
  // 401 refresh failures → clear session, redirect to login
  if (
    error.status === 401 &&
    (error.code === 'REFRESH_TOKEN_INVALID' ||
      error.code === 'REFRESH_TOKEN_REUSED' ||
      error.code === 'TOKEN_INVALID' ||
      error.code === 'UNAUTHENTICATED')
  ) {
    return 'redirect';
  }
  // 403 account state errors → clear session, show message on login
  if (
    error.status === 403 &&
    (error.code === 'ACCOUNT_SUSPENDED' ||
      error.code === 'ACCOUNT_REJECTED' ||
      error.code === 'ACCOUNT_PENDING_APPROVAL')
  ) {
    return 'redirect';
  }
  // 403 PROFILE_INCOMPLETE → redirect to complete-profile
  if (error.status === 403 && error.code === 'PROFILE_INCOMPLETE') {
    return 'redirect';
  }
  // 403 FORBIDDEN → access denied page
  if (error.status === 403 && error.code === 'FORBIDDEN') {
    return 'inline';
  }
  // 404 → not-found state
  if (error.status === 404) {
    return 'inline';
  }
  // 409 specific codes → specific human messages, inline
  if (error.status === 409) {
    return 'inline';
  }
  // 413/415 → file-upload message
  if (error.status === 413 || error.status === 415) {
    return 'inline';
  }
  // 429 → rate limit message
  if (error.status === 429) {
    return 'inline';
  }
  // 500/503 → generic error state
  if (error.status >= 500) {
    return 'toast';
  }
  return 'toast';
}

export const ERROR_MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: 'Invalid email or password.',
  EMAIL_ALREADY_EXISTS: 'An account with this email already exists.',
  PHONE_ALREADY_EXISTS: 'An account with this phone number already exists.',
  PLATE_ALREADY_EXISTS: 'A vehicle with this plate number already exists.',
  ACCOUNT_PENDING_APPROVAL:
    'Your account is pending approval. Please wait for an admin to approve it.',
  ACCOUNT_REJECTED: 'Your account has been rejected. Please contact support.',
  ACCOUNT_SUSPENDED: 'Your account has been suspended. Please contact support.',
  PROFILE_INCOMPLETE: 'Please complete your profile to continue.',
  INVALID_STATE_TRANSITION: 'This action is not allowed in the current state.',
  INSUFFICIENT_STOCK: 'Not enough stock available.',
  VEHICLE_HAS_OPEN_REQUESTS: 'This vehicle has open service requests and cannot be removed.',
  INVOICE_NOT_EDITABLE: 'This invoice cannot be edited after it has been issued.',
  PAYMENT_EXCEEDS_BALANCE: 'Payment amount exceeds the remaining balance.',
  INVOICE_ALREADY_PAID: 'This invoice has already been paid.',
  MECHANIC_AT_CAPACITY: 'This mechanic is at maximum concurrent job capacity.',
  LAST_ADMIN: 'Cannot remove the last active admin.',
  IDEMPOTENCY_KEY_REUSED: 'This request has already been processed.',
  CONFLICT: 'This change conflicts with the current state. Please refresh and try again.',
  FILE_TOO_LARGE: 'File is too large. Maximum size is 5 MB.',
  UNSUPPORTED_MEDIA_TYPE: 'Unsupported file type. Please upload PNG, JPG, or WEBP.',
  RATE_LIMITED: 'Too many attempts. Please try again later.',
  REFRESH_TOKEN_INVALID: 'Session expired. Please sign in again.',
  REFRESH_TOKEN_REUSED: 'Session reuse detected. Please sign in again.',
  TOKEN_INVALID: 'Invalid session. Please sign in again.',
  UNAUTHENTICATED: 'Please sign in to continue.',
  FORBIDDEN: 'You do not have access to this resource.',
  NOT_FOUND: 'The requested resource was not found.',
  INTERNAL_ERROR: 'An unexpected error occurred. Please try again.',
  SERVICE_UNAVAILABLE: 'Service temporarily unavailable. Please try again later.',
} as const;

export function getErrorMessage(code: string, fallback: string): string {
  return ERROR_MESSAGES[code] ?? fallback;
}
