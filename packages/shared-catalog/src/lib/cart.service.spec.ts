import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { concatMap, from } from 'rxjs';
import { CartService } from './cart.service';
import { CART_API_URL, ORDER_API_URL } from './tokens';
import { Cart, OrderReceipt } from '../models/catalog.models';
import { ApiError } from './api-error';

const CART_URL = '/api/cart';
const ORDER_URL = '/api/order';

const EMPTY: Cart = { items: [], totalItems: 0, subTotal: 0, tax: 0, total: 0 };

const line = (variantId: string, price: number, quantity = 1) => ({
  productId: `p-${variantId}`,
  variantId,
  productName: `Tractor ${variantId}`,
  variantName: variantId,
  price,
  quantity,
  image: `${variantId}.png`,
});

const cartOf = (...lines: ReturnType<typeof line>[]): Cart => {
  const subTotal = lines.reduce((a, l) => a + l.price * l.quantity, 0);
  const tax = Math.round(subTotal * 0.21);
  return {
    items: lines,
    totalItems: lines.reduce((a, l) => a + l.quantity, 0),
    subTotal,
    tax,
    total: subTotal + tax,
  };
};

const receipt: OrderReceipt = {
  id: 'o-1',
  firstName: 'A',
  lastName: 'B',
  storeId: 's-1',
  extraPickups: [],
  items: [],
  subTotal: 5000,
  tax: 1050,
  total: 6050,
  placedAt: '2026-12-20T00:00:00Z',
  status: 'PLACED',
};

describe('CartService (server is the source of truth)', () => {
  let service: CartService;
  let httpMock: HttpTestingController;

  const setup = () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CART_API_URL, useValue: CART_URL },
        { provide: ORDER_API_URL, useValue: ORDER_URL },
      ],
    });
    service = TestBed.inject(CartService);
    httpMock = TestBed.inject(HttpTestingController);
  };

  /** Every request must carry the session cookie (C4). */
  const req = (method: string, url: string): TestRequest => {
    const r = httpMock.expectOne({ method, url });
    expect(r.request.withCredentials).toBe(true);
    return r;
  };

  const fail500 = (r: TestRequest) => r.flush({ code: 'INTERNAL', message: 'm', traceId: 't-1' }, { status: 500, statusText: 'x' });
  const failNet = (r: TestRequest) => r.error(new ProgressEvent('error'));

  beforeEach(() => {
    localStorage.clear();
    setup();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('should be created with an empty, not loaded cart', () => {
    expect(service).toBeTruthy();
    expect(service.cart()).toEqual(EMPTY);
    expect(service.cartCount()).toBe(0);
    expect(service.loaded()).toBe(false);
  });

  describe('loadCart (T008)', () => {
    it('GETs the cart with credentials and replaces the signal', () => {
      const server = cartOf(line('AU-07-YE', 5000, 2));
      let got: Cart | undefined;
      service.loadCart().subscribe((c) => (got = c));

      const r = req('GET', CART_URL);
      expect(r.request.responseType).toBe('json');
      r.flush(server);

      expect(got).toEqual(server);
      expect(service.cart()).toEqual(server);
      expect(service.cartCount()).toBe(2);
      expect(service.loaded()).toBe(true);
    });

    it('shows exactly the items and totalItems the server returned (omitted lines do not count)', () => {
      const server = cartOf(line('A', 100));
      service.loadCart().subscribe();
      req('GET', CART_URL).flush(server);
      expect(service.cart().items).toHaveLength(1);
      expect(service.cartCount()).toBe(1);
    });

    it('a missing cookie means an empty server cart, not an error', () => {
      let error: unknown;
      service.loadCart().subscribe({ error: (e) => (error = e) });
      req('GET', CART_URL).flush(EMPTY);
      expect(error).toBeUndefined();
      expect(service.cart()).toEqual(EMPTY);
      expect(service.loaded()).toBe(true);
    });

    const failures: [string, (r: TestRequest) => void, number][] = [
      ['500', fail500, 500],
      ['network down', failNet, 0],
    ];

    it.each(failures)('%s: ApiError and the cart is unchanged (FR-005)', (_n, fail, status) => {
      const before = cartOf(line('A', 100));
      service.loadCart().subscribe();
      req('GET', CART_URL).flush(before);

      let error: unknown;
      service.loadCart().subscribe({ error: (e) => (error = e) });
      fail(req('GET', CART_URL));

      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(status);
      expect(service.cart()).toEqual(before);
    });

    it('a failed first load leaves it not loaded', () => {
      service.loadCart().subscribe({ error: () => undefined });
      fail500(req('GET', CART_URL));
      expect(service.loaded()).toBe(false);
      expect(service.cart()).toEqual(EMPTY);
    });

    it('H10: concurrent loadCart/ensureLoaded subscribers share ONE GET', () => {
      const server = cartOf(line('A', 100));
      const results: Cart[] = [];
      service.loadCart().subscribe((c) => results.push(c));
      service.ensureLoaded().subscribe((c) => results.push(c));
      service.loadCart().subscribe((c) => results.push(c));

      req('GET', CART_URL).flush(server); // expectOne fails if there is more than one

      expect(results).toEqual([server, server, server]);
    });

    it('ensureLoaded emits without a request once loaded', () => {
      const server = cartOf(line('A', 100));
      service.loadCart().subscribe();
      req('GET', CART_URL).flush(server);

      let got: Cart | undefined;
      service.ensureLoaded().subscribe((c) => (got = c));
      httpMock.expectNone(CART_URL);
      expect(got).toEqual(server);
    });

    it('a later loadCart with nothing in flight requests again', () => {
      service.loadCart().subscribe();
      req('GET', CART_URL).flush(EMPTY);
      service.loadCart().subscribe();
      req('GET', CART_URL).flush(cartOf(line('A', 1)));
      expect(service.cartCount()).toBe(1);
    });
  });

  describe('mutations (T009)', () => {
    it('addToCart POSTs only { sku } and replaces the signal with the server cart as is (SC-001)', () => {
      const server = cartOf(line('AU-07-YE', 5000));
      let got: Cart | undefined;
      service.addToCart('AU-07-YE').subscribe((c) => (got = c));

      const r = req('POST', `${CART_URL}/items`);
      expect(r.request.body).toEqual({ sku: 'AU-07-YE' });
      r.flush(server);

      expect(got).toEqual(server);
      expect(service.cart()).toEqual(server);
      expect(service.cart().items[0].price).toBe(5000);
      expect(service.cart().total).toBe(server.total);
      expect(service.cartCount()).toBe(1);
    });

    it('does not recalculate: shows whatever totals the server sent', () => {
      const odd: Cart = { ...cartOf(line('A', 100, 3)), tax: 7, total: 999 };
      service.addToCart('A').subscribe();
      req('POST', `${CART_URL}/items`).flush(odd);
      expect(service.cart().tax).toBe(7);
      expect(service.cart().total).toBe(999);
    });

    it('removeFromCart DELETEs the encoded sku', () => {
      const server = cartOf(line('B', 10));
      service.removeFromCart('A/B C').subscribe();
      req('DELETE', `${CART_URL}/items/A%2FB%20C`).flush(server);
      expect(service.cart()).toEqual(server);
    });

    it('removing an absent SKU: 200 unchanged, no error', () => {
      const same = cartOf(line('B', 10));
      service.loadCart().subscribe();
      req('GET', CART_URL).flush(same);

      let error: unknown;
      service.removeFromCart('ZZ').subscribe({ error: (e) => (error = e) });
      req('DELETE', `${CART_URL}/items/ZZ`).flush(same);
      expect(error).toBeUndefined();
      expect(service.cart()).toEqual(same);
    });

    const addErrors: [string, (r: TestRequest) => void, number, string][] = [
      ['400 limits', (r) => r.flush({ code: 'VALIDATION_ERROR', message: 'm', traceId: 't' }, { status: 400, statusText: 'x' }), 400, 'VALIDATION_ERROR'],
      ['404', (r) => r.flush({ code: 'VARIANT_NOT_FOUND', message: 'm', traceId: 't' }, { status: 404, statusText: 'x' }), 404, 'VARIANT_NOT_FOUND'],
      ['409', (r) => r.flush({ code: 'OUT_OF_STOCK', message: 'm', traceId: 't' }, { status: 409, statusText: 'x' }), 409, 'OUT_OF_STOCK'],
      ['500', fail500, 500, 'INTERNAL'],
      ['network', failNet, 0, 'UNKNOWN'],
    ];

    it.each(addErrors)('addToCart %s: ApiError and cart intact', (_n, fail, status, code) => {
      const before = cartOf(line('A', 100));
      service.loadCart().subscribe();
      req('GET', CART_URL).flush(before);

      let error: unknown;
      service.addToCart('X').subscribe({ error: (e) => (error = e) });
      fail(req('POST', `${CART_URL}/items`));

      expect(error).toBeInstanceOf(ApiError);
      expect(error).toMatchObject({ status, code });
      expect(service.cart()).toEqual(before);
    });

    it.each([
      ['400', (r: TestRequest) => r.flush({ code: 'VALIDATION_ERROR', message: 'm' }, { status: 400, statusText: 'x' })],
      ['500', fail500],
      ['network', failNet],
    ])('removeFromCart %s: ApiError and cart intact', (_n, fail) => {
      const before = cartOf(line('A', 100));
      service.loadCart().subscribe();
      req('GET', CART_URL).flush(before);

      let error: unknown;
      service.removeFromCart('A').subscribe({ error: (e) => (error = e) });
      fail(req('DELETE', `${CART_URL}/items/A`));

      expect(error).toBeInstanceOf(ApiError);
      expect(service.cart()).toEqual(before);
    });
  });

  describe('concurrency (T010, H3)', () => {
    it('same SKU already in flight: no second request, same response for both callers', () => {
      const server = cartOf(line('A', 100));
      const got: Cart[] = [];
      service.addToCart('A').subscribe((c) => got.push(c));
      service.addToCart('A').subscribe((c) => got.push(c));

      req('POST', `${CART_URL}/items`).flush(server);

      expect(got).toEqual([server, server]);
    });

    it('once finished, the same SKU can be requested again', () => {
      service.addToCart('A').subscribe();
      req('POST', `${CART_URL}/items`).flush(cartOf(line('A', 100, 1)));
      service.addToCart('A').subscribe();
      req('POST', `${CART_URL}/items`).flush(cartOf(line('A', 100, 2)));
      expect(service.cartCount()).toBe(2);
    });

    it('different SKUs: one request each, one at a time', () => {
      service.addToCart('A').subscribe();
      service.addToCart('B').subscribe();

      const ra = req('POST', `${CART_URL}/items`); // expectOne: B waits for its turn
      expect(ra.request.body).toEqual({ sku: 'A' });
      ra.flush(cartOf(line('A', 100)));

      const rb = req('POST', `${CART_URL}/items`);
      expect(rb.request.body).toEqual({ sku: 'B' });
      rb.flush(cartOf(line('A', 100), line('B', 200)));
      expect(service.cartCount()).toBe(2);
    });

    it('a failed operation does not stop the next one', () => {
      service.addToCart('A').subscribe({ error: () => undefined });
      service.addToCart('B').subscribe();
      fail500(req('POST', `${CART_URL}/items`));
      req('POST', `${CART_URL}/items`).flush(cartOf(line('B', 200)));
      expect(service.cartCount()).toBe(1);
    });

    it('concatMap chaining (as decide does) keeps working', () => {
      from(['A', 'B']).pipe(concatMap((sku) => service.addToCart(sku))).subscribe();

      req('POST', `${CART_URL}/items`).flush(cartOf(line('A', 100)));
      const r = req('POST', `${CART_URL}/items`);
      expect(r.request.body).toEqual({ sku: 'B' });
      r.flush(cartOf(line('A', 100), line('B', 200)));

      expect(service.cartCount()).toBe(2);
    });

    it('review #1: 3 chained addToCart of the same SKU send 3 POST and end with 3 units', () => {
      let done = false;
      from(['A', 'A', 'A'])
        .pipe(concatMap((sku) => service.addToCart(sku)))
        .subscribe({ complete: () => (done = true) });

      for (const units of [1, 2, 3]) {
        const r = req('POST', `${CART_URL}/items`);
        expect(r.request.body).toEqual({ sku: 'A' });
        r.flush(cartOf(line('A', 100, units)));
      }

      httpMock.expectNone(`${CART_URL}/items`);
      expect(done).toBe(true);
      expect(service.cartCount()).toBe(3);
    });

    it('review #1: a failed add frees the key so the SKU can be retried', () => {
      service.addToCart('A').subscribe({ error: () => undefined });
      req('POST', `${CART_URL}/items`).flush({}, { status: 500, statusText: 'Server Error' });

      service.addToCart('A').subscribe();
      req('POST', `${CART_URL}/items`).flush(cartOf(line('A', 100)));
      expect(service.cartCount()).toBe(1);
    });

    it('B1: a GET requested while a POST is in flight waits for it, so it cannot return the cart from before the POST', () => {
      service.addToCart('B').subscribe();
      service.loadCart().subscribe();

      httpMock.expectNone({ method: 'GET', url: CART_URL });
      req('POST', `${CART_URL}/items`).flush(cartOf(line('B', 200)));
      req('GET', CART_URL).flush(cartOf(line('B', 200)));

      expect(service.cartCount()).toBe(1);
      expect(service.loaded()).toBe(true);
    });

    it('B1: a POST requested while a GET is in flight waits for it', () => {
      service.loadCart().subscribe();
      service.addToCart('B').subscribe();

      httpMock.expectNone({ method: 'POST', url: `${CART_URL}/items` });
      req('GET', CART_URL).flush(EMPTY);
      req('POST', `${CART_URL}/items`).flush(cartOf(line('B', 200)));

      expect(service.cartCount()).toBe(1);
    });

    it('an operation without an answer fails after 10 s and frees the queue', fakeAsync(() => {
      let error: unknown;
      service.addToCart('A').subscribe({ error: (e) => (error = e) });
      service.addToCart('B').subscribe();
      const unanswered = req('POST', `${CART_URL}/items`);

      tick(10_000);

      expect(unanswered.cancelled).toBe(true);
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(0);
      req('POST', `${CART_URL}/items`).flush(cartOf(line('B', 200)));
      expect(service.cartCount()).toBe(1);
    }));

    it('ensureLoaded waits for the operations in the queue, so the guard does not see an old cart', () => {
      service.loadCart().subscribe();
      req('GET', CART_URL).flush(EMPTY);
      service.addToCart('A').subscribe();
      let seen: number | undefined;
      service.ensureLoaded().subscribe((cart) => (seen = cart.totalItems));

      expect(seen).toBeUndefined();
      req('POST', `${CART_URL}/items`).flush(cartOf(line('A', 100)));
      expect(seen).toBe(1);
    });
  });

  describe('placeOrder (T011)', () => {
    const payload = { firstName: 'Ana', lastName: 'Gómez', storeId: 's-1' };

    const loadTwoLines = () => {
      service.loadCart().subscribe();
      req('GET', CART_URL).flush(cartOf(line('A', 100, 2), line('B', 250)));
    };

    it('cart not loaded: loads it first and sends its lines', () => {
      service.placeOrder(payload).subscribe();
      httpMock.expectNone(ORDER_URL);
      req('GET', CART_URL).flush(cartOf(line('A', 100, 2)));

      const r = req('POST', ORDER_URL);
      expect(r.request.body.items).toEqual([{ variantId: 'A', quantity: 2 }]);
      r.flush(receipt, { status: 201, statusText: 'Created' });
      req('DELETE', `${CART_URL}/items/A`).flush(EMPTY);
    });

    it('cart not loaded and the load fails: ApiError and no order is sent', () => {
      let error: unknown;
      service.placeOrder(payload).subscribe({ error: (e) => (error = e) });
      fail500(req('GET', CART_URL));
      expect(error).toMatchObject({ status: 500, code: 'INTERNAL' });
      httpMock.expectNone(ORDER_URL);
    });

    it('review #4: items carry only variantId and quantity (the backend ignores the rest)', () => {
      loadTwoLines();
      service.placeOrder(payload).subscribe();

      const r = req('POST', ORDER_URL);
      expect(r.request.body).toEqual({
        ...payload,
        items: [
          { variantId: 'A', quantity: 2 },
          { variantId: 'B', quantity: 1 },
        ],
      });
      expect('extraPickups' in r.request.body).toBe(false);
      r.flush(receipt, { status: 201, statusText: 'Created' });
      req('DELETE', `${CART_URL}/items/A`).flush(EMPTY);
      req('DELETE', `${CART_URL}/items/B`).flush(EMPTY);
    });

    it('extraPickups: empty is omitted, with values joined by ", "', () => {
      loadTwoLines();
      service.placeOrder({ ...payload, extraPickups: [] }).subscribe();
      const r1 = req('POST', ORDER_URL);
      expect('extraPickups' in r1.request.body).toBe(false);
      r1.flush(receipt, { status: 201, statusText: 'Created' });
      req('DELETE', `${CART_URL}/items/A`).flush(EMPTY);
      req('DELETE', `${CART_URL}/items/B`).flush(EMPTY);

      loadTwoLines();
      service.placeOrder({ ...payload, extraPickups: ['s-2', 's-3'] }).subscribe();
      const r2 = req('POST', ORDER_URL);
      expect(r2.request.body.extraPickups).toBe('s-2, s-3');
      r2.flush(receipt, { status: 201, statusText: 'Created' });
      req('DELETE', `${CART_URL}/items/A`).flush(EMPTY);
      req('DELETE', `${CART_URL}/items/B`).flush(EMPTY);
    });

    it('after 201 removes the lines one by one, in sequence, then emits the receipt', () => {
      loadTwoLines();
      let got: OrderReceipt | undefined;
      service.placeOrder(payload).subscribe((o) => (got = o));

      req('POST', ORDER_URL).flush(receipt, { status: 201, statusText: 'Created' });
      expect(got).toBeUndefined();

      // Only the first DELETE is out; the second waits for it.
      const d1 = req('DELETE', `${CART_URL}/items/A`);
      httpMock.expectNone(`${CART_URL}/items/B`);
      d1.flush(cartOf(line('B', 250)));
      expect(got).toBeUndefined();

      req('DELETE', `${CART_URL}/items/B`).flush(EMPTY);
      expect(got).toEqual(receipt);
      expect(service.cart()).toEqual(EMPTY);
    });

    it('a failed DELETE neither cancels the next ones nor hides the receipt; signal keeps the last successful DELETE', () => {
      loadTwoLines();
      let got: OrderReceipt | undefined;
      let error: unknown;
      service.placeOrder(payload).subscribe({ next: (o) => (got = o), error: (e) => (error = e) });

      req('POST', ORDER_URL).flush(receipt, { status: 201, statusText: 'Created' });
      fail500(req('DELETE', `${CART_URL}/items/A`));
      const afterB = cartOf(line('A', 100, 2));
      req('DELETE', `${CART_URL}/items/B`).flush(afterB);

      expect(error).toBeUndefined();
      expect(got).toEqual(receipt);
      expect(service.cart()).toEqual(afterB);
    });
    it('a DELETE without an answer is cancelled after 5 s: the receipt arrives and the line can be removed again', fakeAsync(() => {
      loadTwoLines();
      let got: OrderReceipt | undefined;
      service.placeOrder(payload).subscribe((o) => (got = o));
      req('POST', ORDER_URL).flush(receipt, { status: 201, statusText: 'Created' });
      const unanswered = req('DELETE', `${CART_URL}/items/A`);

      tick(5_000);

      expect(got).toEqual(receipt);
      expect(unanswered.cancelled).toBe(true);
      expect(service.cartCount()).toBe(3); // the page uses it to tell that the basket was not emptied
      service.removeFromCart('A').subscribe();
      req('DELETE', `${CART_URL}/items/A`).flush(cartOf(line('B', 200))); // sent at once, not held
      expect(service.cartCount()).toBe(1);
    }));


    const orderErrors: [string, (r: TestRequest) => void, number, string][] = [
      ['400', (r) => r.flush({ code: 'VALIDATION_ERROR', message: 'm', details: { firstName: 'x' } }, { status: 400, statusText: 'x' }), 400, 'VALIDATION_ERROR'],
      ['404 STORE_NOT_FOUND', (r) => r.flush({ code: 'STORE_NOT_FOUND', message: 'm' }, { status: 404, statusText: 'x' }), 404, 'STORE_NOT_FOUND'],
      ['404 VARIANT_NOT_FOUND', (r) => r.flush({ code: 'VARIANT_NOT_FOUND', message: 'm' }, { status: 404, statusText: 'x' }), 404, 'VARIANT_NOT_FOUND'],
      ['409 OUT_OF_STOCK', (r) => r.flush({ code: 'OUT_OF_STOCK', message: 'm' }, { status: 409, statusText: 'x' }), 409, 'OUT_OF_STOCK'],
      ['500', fail500, 500, 'INTERNAL'],
      ['network', failNet, 0, 'UNKNOWN'],
    ];

    it.each(orderErrors)('%s: ApiError, cart intact and nothing removed', (_n, fail, status, code) => {
      loadTwoLines();
      const before = service.cart();
      let error: unknown;
      service.placeOrder(payload).subscribe({ error: (e) => (error = e) });

      fail(req('POST', ORDER_URL));

      expect(error).toBeInstanceOf(ApiError);
      expect(error).toMatchObject({ status, code });
      expect(service.cart()).toEqual(before);
      httpMock.expectNone({ method: 'DELETE', url: `${CART_URL}/items/A` });
    });

    it('409 CART_EMPTY: also refreshes with GET and rethrows the error', () => {
      loadTwoLines();
      let error: unknown;
      service.placeOrder(payload).subscribe({ error: (e) => (error = e) });

      req('POST', ORDER_URL).flush({ code: 'CART_EMPTY', message: 'm', traceId: 't-9' }, { status: 409, statusText: 'x' });
      req('GET', CART_URL).flush(EMPTY);

      expect(error).toMatchObject({ status: 409, code: 'CART_EMPTY', traceId: 't-9' });
      expect(service.cart()).toEqual(EMPTY);
    });

    it('getOrder is unchanged: GET ORDER_URL/{id}', () => {
      let got: OrderReceipt | undefined;
      service.getOrder('o-1').subscribe((o) => (got = o));
      req('GET', `${ORDER_URL}/o-1`).flush(receipt);
      expect(got).toEqual(receipt);
    });

    it('review #3: getOrder encodes the id (no path traversal or query injection)', () => {
      service.getOrder('../cart?x=1').subscribe();
      req('GET', `${ORDER_URL}/..%2Fcart%3Fx%3D1`).flush(receipt);
    });
  });

  describe('localStorage (H11, FR-003)', () => {
    beforeEach(() => {
      // Start from a fresh injector: the service under test must be built with the key present.
      TestBed.resetTestingModule();
    });

    it('removes the legacy tractor_cart key on construction without reading it, and never writes', () => {
      localStorage.setItem('tractor_cart', JSON.stringify(cartOf(line('OLD', 1))));
      const getItem = jest.spyOn(Storage.prototype, 'getItem');
      const setItem = jest.spyOn(Storage.prototype, 'setItem');

      setup();

      expect(getItem).not.toHaveBeenCalled(); // never read
      expect(Object.keys(localStorage)).not.toContain('tractor_cart'); // removed (no getItem needed)
      expect(service.cart()).toEqual(EMPTY);

      service.addToCart('A').subscribe();
      req('POST', `${CART_URL}/items`).flush(cartOf(line('A', 100)));
      expect(setItem).not.toHaveBeenCalled();

      getItem.mockRestore();
      setItem.mockRestore();
    });

    it('survives a storage that throws', () => {
      const spy = jest.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
        throw new Error('denied');
      });
      expect(() => setup()).not.toThrow();
      spy.mockRestore();
    });
  });
});
