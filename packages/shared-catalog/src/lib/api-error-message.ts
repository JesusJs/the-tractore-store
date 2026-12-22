import { ApiError } from './api-error';

/** User-facing text (fixed table, see contracts/api-error.md). Never shows backend `message`/`details`. */
export interface ApiErrorContext {
  /** `POST /cart/items`: a 400 without `details` means the basket limits (50 lines / 99 units). */
  operation: 'cart-add';
  /** Units the server accepted before the failure and units asked for, to word a partial `OUT_OF_STOCK`. */
  added?: number;
  requested?: number;
  /** Units still available after the failure (stock minus the basket), to word the case where none were added. */
  available?: number;
}

const units = (n: number) => `${n} ${n === 1 ? 'unit' : 'units'}`;

export function apiErrorMessage(err: ApiError, ctx?: ApiErrorContext): string {
  if (ctx?.operation === 'cart-add' && err.status === 400 && err.code === 'VALIDATION_ERROR' && !err.details) {
    return 'Your basket has reached its limit (50 different items, 99 units each).';
  }
  if (ctx?.operation === 'cart-add' && err.code === 'OUT_OF_STOCK' && ctx.added !== undefined && ctx.requested !== undefined) {
    if (ctx.added === 0) return ctx.available ? `Only ${ctx.available} available` : 'This item is out of stock.';
    return `Added ${ctx.added} of ${units(ctx.requested)}. ${ctx.requested - ctx.added} could not be added because there is not enough stock.`;
  }
  if (err.code === 'VARIANT_NOT_FOUND') return 'This product or variant no longer exists.';
  if (err.code === 'OUT_OF_STOCK') return 'Not enough stock for this item.';
  if (err.status === 0) return 'Cannot reach the server. Check your connection and try again.';
  if (err.status >= 500) return 'Something went wrong on our side. Please try again later.';
  if (err.status === 404) return 'We could not find what you asked for.';
  if (err.status === 409) return 'This action cannot be completed right now.';
  return 'The request could not be processed.';
}
