import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';

const GENERIC_MESSAGE = 'Unexpected error';

export interface ApiErrorInit {
  status: number;
  code: string;
  message: string;
  details?: Record<string, unknown>;
  traceId?: string;
}

/** Typed error of the backend contract `{ code, message, details?, traceId }`. */
export class ApiError {
  readonly status: number;
  /** `'UNKNOWN'` is a front-only value for bodies outside the contract. */
  readonly code: string;
  readonly message: string;
  readonly details?: Record<string, unknown>;
  readonly traceId?: string;

  constructor(init: ApiErrorInit) {
    this.status = init.status;
    this.code = init.code;
    this.message = init.message;
    this.details = init.details;
    this.traceId = init.traceId;
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const nonEmptyString = (v: unknown): v is string => typeof v === 'string' && v.length > 0;

function headerTraceId(headers?: HttpHeaders): string | undefined {
  try {
    return headers?.get('X-Trace-Id') ?? undefined;
  } catch {
    return undefined;
  }
}

/** Total: never throws. Accepts an object, a JSON string or anything else. */
export function parseApiError(body: unknown, headers?: HttpHeaders, status = 0): ApiError {
  let data: unknown = body;
  if (typeof body === 'string') {
    try {
      data = JSON.parse(body);
    } catch {
      data = undefined;
    }
  }

  const trace = headerTraceId(headers);

  if (isRecord(data) && nonEmptyString(data['code']) && nonEmptyString(data['message'])) {
    return new ApiError({
      status,
      code: data['code'],
      message: data['message'],
      details: isRecord(data['details']) ? data['details'] : undefined,
      traceId: nonEmptyString(data['traceId']) ? data['traceId'] : trace,
    });
  }

  return new ApiError({ status, code: 'UNKNOWN', message: GENERIC_MESSAGE, traceId: trace });
}

/**
 * Logs an HTTP failure with only non-sensitive fields (status, code, traceId):
 * never the `HttpErrorResponse` itself, which carries URL, headers and body.
 */
export function logHttpError(label: string, err: unknown): void {
  const e = toApiError(err);
  console.error(label, e.status, e.code, e.traceId ?? '');
}

/** Normalises anything thrown by the HTTP layer into an `ApiError`. */
export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (err instanceof HttpErrorResponse) {
    return parseApiError(err.error, err.headers, err.status);
  }
  return new ApiError({ status: 0, code: 'UNKNOWN', message: GENERIC_MESSAGE });
}
