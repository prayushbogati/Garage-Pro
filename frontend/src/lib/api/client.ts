import createClient from 'openapi-fetch';
import { normaliseError } from './errors';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Generated OpenAPI types are incomplete for auth endpoints; client is typed loosely until full schema coverage is added.
export type Paths = any;

const rawClient = createClient<Paths>({
  baseUrl: '/api/backend',
});

const HTTP_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS', 'TRACE']);

interface OpenApiResult {
  error?: unknown;
  response?: Response;
  [key: string]: unknown;
}

/**
 * `openapi-fetch` concatenates `baseUrl + path` verbatim (and strips a trailing slash from
 * `baseUrl`), while feature hooks pass paths without a leading slash (e.g. `'vehicles'`).
 * Normalise those paths so every request resolves to `/api/backend/<path>`.
 *
 * It also returns the parsed error body without the HTTP status; attach the status so
 * `normaliseError` can map `422`/`404`/`409` responses correctly.
 */
export const apiClient = new Proxy(rawClient, {
  get(target, prop, receiver) {
    const value = Reflect.get(target, prop, receiver);

    if (typeof value === 'function' && typeof prop === 'string' && HTTP_METHODS.has(prop)) {
      return async (path: string, ...args: unknown[]) => {
        const normalisedPath = path.startsWith('/') ? path : `/${path}`;
        const result = await (
          value as (p: string, ...rest: unknown[]) => Promise<OpenApiResult>
        ).call(target, normalisedPath, ...args);

        if (result && typeof result === 'object' && result.error) {
          return {
            ...result,
            error: normaliseError({
              status: result.response?.status ?? 500,
              data: result.error,
            }),
          };
        }

        return result;
      };
    }

    if (typeof value === 'function') {
      return value.bind(target);
    }

    return value;
  },
}) as typeof rawClient;

export type { ApiError, NormalisedError, ErrorAction } from './errors';
export { normaliseError, getErrorMessage, ERROR_MESSAGES } from './errors';
