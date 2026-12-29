import { describe, it, expect } from 'vitest';
import { normaliseError, getErrorMessage } from '@/lib/api/errors';

describe('normaliseError', () => {
  const validationBody = {
    error: {
      code: 'VALIDATION_FAILED',
      message: 'Request validation failed',
      details: [{ field: 'plateNumber', code: 'INVALID_FORMAT', message: 'Invalid plate' }],
      requestId: 'req-1',
    },
  };

  it('maps a 422 validation body to form-field action with details', () => {
    const result = normaliseError({ status: 422, data: validationBody });

    expect(result.status).toBe(422);
    expect(result.code).toBe('VALIDATION_FAILED');
    expect(result.action).toBe('form-field');
    expect(result.details).toEqual(validationBody.error.details);
    expect(result.requestId).toBe('req-1');
  });

  it('maps a 409 conflict body to an inline message from the shared error map', () => {
    const result = normaliseError({
      status: 409,
      data: { error: { code: 'PLATE_ALREADY_EXISTS', message: 'Conflict' } },
    });

    expect(result.action).toBe('inline');
    expect(result.code).toBe('PLATE_ALREADY_EXISTS');
    expect(getErrorMessage(result.code, result.message)).toBe(
      'A vehicle with this plate number already exists.'
    );
  });

  it('returns an already-normalised error unchanged (hooks re-normalise it in components)', () => {
    const first = normaliseError({ status: 422, data: validationBody });
    const second = normaliseError(first);

    expect(second).toBe(first);
    expect(second.code).toBe('VALIDATION_FAILED');
    expect(second.action).toBe('form-field');
  });

  it('falls back to a generic internal error for unknown shapes', () => {
    const result = normaliseError(new Error('network down'));

    expect(result.status).toBe(500);
    expect(result.code).toBe('INTERNAL_ERROR');
    expect(result.action).toBe('toast');
  });
});
