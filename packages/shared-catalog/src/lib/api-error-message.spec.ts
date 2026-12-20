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

  describe('cart-add context (H8)', () => {
    const limit = 'Your basket has reached its limit (50 different items, 99 units each).';
    const generic = 'The request could not be processed.';
    const noDetails = new ApiError({ status: 400, code: 'VALIDATION_ERROR', message: 'BACKEND SECRET TEXT' });

    it('400 VALIDATION_ERROR without details => limits text', () => {
      expect(apiErrorMessage(noDetails, { operation: 'cart-add' })).toBe(limit);
    });

    it('without context keeps the generic text', () => {
      expect(apiErrorMessage(noDetails)).toBe(generic);
    });

    it('with details present keeps the generic text', () => {
      const withDetails = new ApiError({ status: 400, code: 'VALIDATION_ERROR', message: 'x', details: { sku: 'bad' } });
      expect(apiErrorMessage(withDetails, { operation: 'cart-add' })).toBe(generic);
    });

    it('other status or code keeps the usual text', () => {
      expect(apiErrorMessage(mk(400, 'OTHER'), { operation: 'cart-add' })).toBe(generic);
      expect(apiErrorMessage(mk(500, 'VALIDATION_ERROR'), { operation: 'cart-add' })).toBe(
        'Something went wrong on our side. Please try again later.'
      );
    });

    it('never returns the backend message', () => {
      expect(apiErrorMessage(noDetails, { operation: 'cart-add' })).not.toContain('BACKEND SECRET');
    });
  });

  it('never exposes the backend message or details', () => {
    for (const [, err] of cases) {
      expect(apiErrorMessage(err)).not.toContain('BACKEND SECRET');
    }
  });
});
