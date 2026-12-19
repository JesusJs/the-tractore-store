import { ApiError } from './api-error';

/** User-facing text (fixed table, see contracts/api-error.md). Never shows backend `message`/`details`. */
export function apiErrorMessage(err: ApiError): string {
  if (err.code === 'VARIANT_NOT_FOUND') return 'This product or variant no longer exists.';
  if (err.code === 'OUT_OF_STOCK') return 'Not enough stock for this item.';
  if (err.status === 0) return 'Cannot reach the server. Check your connection and try again.';
  if (err.status >= 500) return 'Something went wrong on our side. Please try again later.';
  if (err.status === 404) return 'We could not find what you asked for.';
  if (err.status === 409) return 'This action cannot be completed right now.';
  return 'The request could not be processed.';
}
