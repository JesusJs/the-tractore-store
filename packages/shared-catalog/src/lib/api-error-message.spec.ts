import { ApiError } from './api-error';
import { apiErrorMessage } from './api-error-message';

const mk = (status: number, code: string) => new ApiError({ status, code, message: 'BACKEND SECRET TEXT', details: { a: 1 } });

describe('apiErrorMessage', () => {
  const cases: [string, ApiError, string][] = [
    ['VARIANT_NOT_FOUND', mk(404, 'VARIANT_NOT_FOUND'), 'This product or variant no longer exists.'],
    ['OUT_OF_STOCK', mk(409, 'OUT_OF_STOCK'), 'Not enough stock for this item.'],
    ['network', mk(0, 'UNKNOWN'), 'Cannot reach the server. Check your connection and try again.'],
    ['500', mk(500, 'INTERNAL'), 'Something went wrong on our side. Please try again later.'],
    ['502', mk(502, 'UNKNOWN'), 'Something went wrong on our side. Please try again later.'],
    ['404 other', mk(404, 'NOT_FOUND'), 'We could not find what you asked for.'],
    ['409 other', mk(409, 'CART_EMPTY'), 'This action cannot be completed right now.'],
    ['400', mk(400, 'VALIDATION'), 'The request could not be processed.'],
    ['413', mk(413, 'TOO_LARGE'), 'The request could not be processed.'],
  ];

  it.each(cases)('%s', (_n, err, text) => {
    expect(apiErrorMessage(err)).toBe(text);
  });

  it('evaluates code before status', () => {
    expect(apiErrorMessage(mk(500, 'OUT_OF_STOCK'))).toBe('Not enough stock for this item.');
  });

  it('never exposes the backend message or details', () => {
    for (const [, err] of cases) {
      expect(apiErrorMessage(err)).not.toContain('BACKEND SECRET');
    }
  });
});
