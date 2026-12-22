import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { BehaviorSubject, NEVER, Observable, Subject, of, throwError } from 'rxjs';
import { ApiError, CartService, ProductService, provideTestApiBaseUrl } from '@the-tractor-store/shared-catalog';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { RemoteEntryComponent } from './entry.component';

const product = {
  id: 'p1', name: 'Tractor', brand: 'B', description: 'd', image: '', price: 100,
  highlights: ['h'], variants: ['v1', 'v2'],
};

const apiError = (status: number, code: string, traceId = 'trace-77') =>
  new ApiError({ status, code, message: 'BACKEND TEXT', traceId });

describe('mfe-decide RemoteEntryComponent', () => {
  let fixture: ComponentFixture<RemoteEntryComponent>;
  let inventory$: Observable<{ sku: string; stock: number }>;
  let addToCart: jest.Mock;
  let loadCart: jest.Mock;
  let getRecommendations: jest.Mock;
  let cartLines: { variantId: string; quantity: number }[];
  const el = () => fixture.nativeElement as HTMLElement;
  const addButton = () =>
    Array.from(el().querySelectorAll('ds-button button')).find((b) => /basket|adding/i.test(b.textContent ?? '')) as HTMLButtonElement;

  async function setup(opts: { inventory: Observable<{ sku: string; stock: number }>; add?: jest.Mock; data?: Observable<unknown>; inCart?: { variantId: string; quantity: number }[] }) {
    inventory$ = opts.inventory;
    getRecommendations = jest.fn(() => of([]));
    cartLines = opts.inCart ?? [];
    loadCart = jest.fn(() => of({}));
    addToCart = opts.add ?? jest.fn(() => of({ items: [], totalItems: 1, subTotal: 0, tax: 0, total: 0 }));
    await TestBed.configureTestingModule({
      imports: [RemoteEntryComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { data: opts.data ?? of({ resolvedProduct: product }) } },
        { provide: ProductService, useValue: { getInventory: () => inventory$, getRecommendations } },
        { provide: CartService, useValue: { addToCart, loadCart, cartCount: () => 0, cart: () => ({ items: cartLines }) } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(RemoteEntryComponent);
    fixture.detectChanges();
  }

  describe('availability and button (FR-008, scenarios 6-8)', () => {
    it('disables the button while availability is loading', async () => {
      await setup({ inventory: NEVER });
      expect(addButton().disabled).toBe(true);
    });

    it('disables the button and says "Availability unavailable" when the check fails', async () => {
      await setup({ inventory: throwError(() => apiError(500, 'INTERNAL')) });
      fixture.detectChanges();
      expect(addButton().disabled).toBe(true);
      expect(el().textContent).toContain('Availability unavailable');
    });

    it('disables the button and says "Out of stock" with stock 0', async () => {
      await setup({ inventory: of({ sku: 'v1', stock: 0 }) });
      fixture.detectChanges();
      expect(addButton().disabled).toBe(true);
      expect(el().textContent).toContain('Out of stock');
    });

    it('enables the button with stock > 0 and a selected variant', async () => {
      await setup({ inventory: of({ sku: 'v1', stock: 5 }) });
      fixture.detectChanges();
      expect(addButton().disabled).toBe(false);
    });

    it('a late answer for another variant does not change the stock shown', async () => {
      const first = new Subject<{ sku: string; stock: number }>();
      await setup({ inventory: first });
      inventory$ = of({ sku: 'v2', stock: 0 });
      fixture.componentInstance.onVariantSelected('v2');
      first.next({ sku: 'v1', stock: 7 });
      fixture.detectChanges();
      expect(el().textContent).toContain('Out of stock');
      expect(addButton().disabled).toBe(true);
    });
  });

  describe('add to basket errors (FR-003, FR-004, FR-006)', () => {
    it.each([
      [404, 'VARIANT_NOT_FOUND', 'This product or variant no longer exists.'],
    ])('shows a specific ds-alert with traceId for %s %s', async (status, code, text) => {
      await setup({
        inventory: of({ sku: 'v1', stock: 5 }),
        add: jest.fn(() => throwError(() => apiError(status, code))),
      });
      fixture.detectChanges();
      addButton().click();
      fixture.detectChanges();

      const alert = el().querySelector('ds-alert') as HTMLElement;
      expect(alert).not.toBeNull();
      expect(alert.textContent).toContain(text);
      expect(alert.textContent).toContain('Reference: trace-77');
      expect(alert.textContent).not.toContain('BACKEND TEXT');
      expect(el().textContent).not.toContain('Added to cart');
    });

    it('400 VALIDATION_ERROR without details shows the basket-limit text (cart-add context)', async () => {
      await setup({
        inventory: of({ sku: 'v1', stock: 5 }),
        add: jest.fn(() => throwError(() => apiError(400, 'VALIDATION_ERROR'))),
      });
      fixture.detectChanges();
      addButton().click();
      fixture.detectChanges();
      const alert = el().querySelector('ds-alert') as HTMLElement;
      expect(alert.textContent).toContain('Your basket has reached its limit (50 different items, 99 units each).');
      expect(alert.textContent).toContain('Reference: trace-77');
    });

    it('quantity N with a non-stock failure part-way: stops there and shows the error alert', async () => {
      const add = jest
        .fn()
        .mockReturnValueOnce(of({ items: [], totalItems: 1, subTotal: 0, tax: 0, total: 0 }))
        .mockReturnValueOnce(throwError(() => apiError(500, 'INTERNAL')))
        .mockReturnValue(of({}));
      await setup({ inventory: of({ sku: 'v1', stock: 5 }), add });
      fixture.detectChanges();
      fixture.componentInstance.quantity.set(3);
      addButton().click();
      fixture.detectChanges();
      expect(add).toHaveBeenCalledTimes(2); // concatMap stops at the first error
      expect(el().querySelector('ds-alert')?.textContent).toContain('Something went wrong on our side.');
      expect(el().querySelector('ds-alert')?.textContent).toContain('Error');
    });

    it('dismissing the alert clears it', async () => {
      await setup({
        inventory: of({ sku: 'v1', stock: 5 }),
        add: jest.fn(() => throwError(() => apiError(409, 'OUT_OF_STOCK'))),
      });
      fixture.detectChanges();
      addButton().click();
      fixture.detectChanges();
      (el().querySelector('ds-alert button[aria-label="Dismiss"]') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(el().querySelector('ds-alert')).toBeNull();
    });

    it('clears a previous alert when another variant is selected (review 002 #15)', async () => {
      await setup({
        inventory: of({ sku: 'v1', stock: 5 }),
        add: jest.fn(() => throwError(() => apiError(409, 'OUT_OF_STOCK'))),
      });
      fixture.detectChanges();
      addButton().click();
      fixture.detectChanges();
      expect(el().querySelector('ds-alert')).not.toBeNull();
      fixture.componentInstance.onVariantSelected('v2');
      fixture.detectChanges();
      expect(el().querySelector('ds-alert')).toBeNull();
    });

    it('clears a previous alert when another product is opened in the same page', async () => {
      const data$ = new BehaviorSubject({ resolvedProduct: product });
      await setup({
        inventory: of({ sku: 'v1', stock: 5 }),
        add: jest.fn(() => throwError(() => apiError(409, 'OUT_OF_STOCK'))),
        data: data$,
      });
      fixture.detectChanges();
      addButton().click();
      fixture.detectChanges();
      expect(el().querySelector('ds-alert')).not.toBeNull();
      data$.next({ resolvedProduct: { ...product, id: 'p2', name: 'Other', variants: ['w1'] } });
      fixture.detectChanges();
      expect(el().querySelector('ds-alert')).toBeNull();
    });

    it('shows no alert on a successful add', async () => {
      await setup({ inventory: of({ sku: 'v1', stock: 5 }) });
      fixture.detectChanges();
      addButton().click();
      fixture.detectChanges();
      expect(addToCart).toHaveBeenCalledWith('v1');
      expect(el().querySelector('ds-alert')).toBeNull();
    });
  });

  describe('quantity limited by the available stock (manual finding H-M1)', () => {
    const plus = () => el().querySelector('button[aria-label="Increase quantity"]') as HTMLButtonElement;
    const minus = () => el().querySelector('button[aria-label="Decrease quantity"]') as HTMLButtonElement;
    const alerts = () => Array.from(el().querySelectorAll('ds-alert')) as HTMLElement[];
    const clickPlus = (n: number) => {
      for (let i = 0; i < n; i++) {
        plus().click();
        fixture.detectChanges();
      }
    };

    it('the + button stops at the stock and says "Only N available"', async () => {
      await setup({ inventory: of({ sku: 'v1', stock: 7 }) });
      fixture.detectChanges();
      expect(el().textContent).not.toContain('Only');
      clickPlus(9);
      expect(fixture.componentInstance.quantity()).toBe(7);
      expect(plus().disabled).toBe(true);
      expect(el().textContent).toContain('Only 7 available');
      expect(minus().disabled).toBe(false);
    });

    it('subtracts the units already in the basket for that SKU (not other SKUs)', async () => {
      await setup({
        inventory: of({ sku: 'v1', stock: 7 }),
        inCart: [{ variantId: 'v1', quantity: 4 }, { variantId: 'v2', quantity: 6 }],
      });
      fixture.detectChanges();
      clickPlus(9);
      expect(fixture.componentInstance.quantity()).toBe(3);
      expect(plus().disabled).toBe(true);
      expect(el().textContent).toContain('Only 3 available');
    });

    it('with every unit already in the basket the button is disabled and nothing is sent', async () => {
      await setup({ inventory: of({ sku: 'v1', stock: 7 }), inCart: [{ variantId: 'v1', quantity: 7 }] });
      fixture.detectChanges();
      expect(addButton().disabled).toBe(true);
      expect(plus().disabled).toBe(true);
      expect(el().textContent).toContain('All available units are already in your basket');
      expect(el().textContent).not.toContain('Only 0 available');
      fixture.componentInstance.addToCart();
      expect(addToCart).not.toHaveBeenCalled();
    });

    it('sends nothing when the quantity exceeds what is available', async () => {
      await setup({ inventory: of({ sku: 'v1', stock: 7 }) });
      fixture.detectChanges();
      fixture.componentInstance.quantity.set(9);
      fixture.componentInstance.addToCart();
      expect(addToCart).not.toHaveBeenCalled();
      expect(fixture.componentInstance.isAddingToCart()).toBe(false);
      expect(el().querySelector('ds-alert')).toBeNull();
    });

    it('the limit follows the variant selected', async () => {
      await setup({ inventory: of({ sku: 'v1', stock: 2 }) });
      fixture.detectChanges();
      clickPlus(5);
      expect(fixture.componentInstance.quantity()).toBe(2);
      inventory$ = of({ sku: 'v2', stock: 5 });
      fixture.componentInstance.onVariantSelected('v2');
      fixture.detectChanges();
      expect(fixture.componentInstance.quantity()).toBe(1);
      expect(plus().disabled).toBe(false);
      clickPlus(9);
      expect(fixture.componentInstance.quantity()).toBe(5);
    });

    it('a 409 OUT_OF_STOCK part-way shows a warning (not "Error") with the counts, the reference small, and reloads the basket', async () => {
      const ok = { items: [], totalItems: 1, subTotal: 0, tax: 0, total: 0 };
      const add = jest
        .fn()
        .mockReturnValueOnce(of(ok))
        .mockReturnValueOnce(of(ok))
        .mockReturnValueOnce(throwError(() => apiError(409, 'OUT_OF_STOCK', 'trace-409')));
      await setup({ inventory: of({ sku: 'v1', stock: 7 }), add });
      fixture.detectChanges();
      fixture.componentInstance.quantity.set(5); // stale stock: the server has less
      addButton().click();
      fixture.detectChanges();

      expect(add).toHaveBeenCalledTimes(3);
      expect(loadCart).toHaveBeenCalledTimes(1);
      expect(alerts()).toHaveLength(1);
      const text = alerts()[0].textContent ?? '';
      expect(text).toContain('Warning');
      expect(text).not.toContain('Error');
      expect(text).toContain('Added 2 of 5 units. 3 could not be added because there is not enough stock.');
      expect(text).toContain('Reference: trace-409');
      expect(text).not.toContain('BACKEND TEXT');
      expect(alerts()[0].querySelector('[role="status"]')).not.toBeNull();
      expect(alerts()[0].querySelector('small')?.textContent).toContain('trace-409');
      expect(el().textContent).not.toContain('Added to cart');
    });

    it('a 409 on the first unit with no stock left says "This item is out of stock." (no counts)', async () => {
      await setup({ inventory: of({ sku: 'v1', stock: 5 }), add: jest.fn(() => throwError(() => apiError(409, 'OUT_OF_STOCK', 'trace-0'))) });
      fixture.detectChanges();
      inventory$ = of({ sku: 'v1', stock: 0 }); // what the reload after the 409 finds
      addButton().click();
      fixture.detectChanges();
      const text = alerts()[0].textContent ?? '';
      expect(text).toContain('This item is out of stock.');
      expect(text).not.toContain('Added');
      expect(text).toContain('Warning');
      expect(text).toContain('Reference: trace-0');
    });

    it('a 409 on the first unit with some stock left says "Only N available"', async () => {
      await setup({
        inventory: of({ sku: 'v1', stock: 5 }),
        add: jest.fn(() => throwError(() => apiError(409, 'OUT_OF_STOCK'))),
        inCart: [{ variantId: 'v1', quantity: 2 }],
      });
      fixture.detectChanges();
      addButton().click();
      fixture.detectChanges();
      const text = alerts()[0].textContent ?? '';
      expect(text).toContain('Only 3 available');
      expect(text).not.toContain('Added');
      expect(text).not.toContain('out of stock');
    });

    it('the notice does not flash "out of stock" while the stock is read again', async () => {
      await setup({
        inventory: of({ sku: 'v1', stock: 5 }),
        add: jest.fn(() => throwError(() => apiError(409, 'OUT_OF_STOCK'))),
        inCart: [{ variantId: 'v1', quantity: 2 }],
      });
      fixture.detectChanges();
      inventory$ = NEVER; // reload still in flight
      addButton().click();
      fixture.detectChanges();
      expect(alerts()[0].textContent).toContain('Only 3 available');
    });

    it('a failing reload after the 409 does not hide the warning or throw', async () => {
      await setup({ inventory: of({ sku: 'v1', stock: 5 }), add: jest.fn(() => throwError(() => apiError(409, 'OUT_OF_STOCK'))) });
      loadCart.mockReturnValue(throwError(() => apiError(500, 'INTERNAL')));
      fixture.detectChanges();
      addButton().click();
      fixture.detectChanges();
      expect(alerts()).toHaveLength(1);
      expect(alerts()[0].textContent).toContain('Warning');
    });

    it('dismissing the warning, or choosing another variant, clears it', async () => {
      await setup({ inventory: of({ sku: 'v1', stock: 5 }), add: jest.fn(() => throwError(() => apiError(409, 'OUT_OF_STOCK'))) });
      fixture.detectChanges();
      addButton().click();
      fixture.detectChanges();
      (el().querySelector('ds-alert button[aria-label="Dismiss"]') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(alerts()).toHaveLength(0);

      addButton().click();
      fixture.detectChanges();
      expect(alerts()).toHaveLength(1);
      fixture.componentInstance.onVariantSelected('v2');
      fixture.detectChanges();
      expect(alerts()).toHaveLength(0);
    });

    it('with the real CartService: stale stock (9 shown, 7 real) => 7 POSTs, then the 409 warning and one GET /cart', async () => {
      await TestBed.configureTestingModule({
        imports: [RemoteEntryComponent],
        providers: [
          provideRouter([]),
          provideHttpClient(),
          provideHttpClientTesting(),
          provideTestApiBaseUrl(),
          { provide: ActivatedRoute, useValue: { data: of({ resolvedProduct: product }) } },
          { provide: ProductService, useValue: { getInventory: () => of({ sku: 'v1', stock: 9 }), getRecommendations: () => of([]) } },
        ],
      }).compileComponents();
      const http = TestBed.inject(HttpTestingController);
      fixture = TestBed.createComponent(RemoteEntryComponent);
      fixture.detectChanges();
      fixture.componentInstance.quantity.set(9);
      addButton().click(); // stock says 9, the server only has 7

      const line = (units: number) => ({
        items: [{ productId: 'p1', variantId: 'v1', productName: 'Tractor', variantName: 'v1', price: 100, quantity: units, image: '' }],
        totalItems: units, subTotal: 100 * units, tax: 0, total: 100 * units,
      });
      for (let units = 1; units <= 7; units++) {
        http.expectOne((q) => q.method === 'POST' && q.url.endsWith('/cart/items')).flush(line(units));
      }
      http
        .expectOne((q) => q.method === 'POST' && q.url.endsWith('/cart/items'))
        .flush({ code: 'OUT_OF_STOCK', message: 'BACKEND TEXT', traceId: 'trace-real' }, { status: 409, statusText: 'Conflict' });
      http.expectOne((q) => q.method === 'GET' && q.url.endsWith('/cart')).flush(line(7));
      fixture.detectChanges();

      const text = el().querySelector('ds-alert')?.textContent ?? '';
      expect(text).toContain('Warning');
      expect(text).toContain('Added 7 of 9 units. 2 could not be added because there is not enough stock.');
      expect(text).toContain('Reference: trace-real');
      expect(TestBed.inject(CartService).cartCount()).toBe(7);
      http.verify();
    });
  });

  // US3 (T052): selector <-> index.html contract
  describe('selector contract', () => {
    const selector = (RemoteEntryComponent as unknown as { ɵcmp: { selectors: string[][] } }).ɵcmp.selectors[0][0];

    it('is kebab-case app-mfe-decide-entry', () => {
      expect(selector).toBe('app-mfe-decide-entry');
    });

    it('matches the tag in src/index.html', () => {
      const html = readFileSync(resolve(__dirname, '../../index.html'), 'utf8');
      expect(html).toContain(`<${selector}>`);
    });
  });

  // US3 (T055): template a11y and empty-function regression
  describe('a11y and recommendations (US3)', () => {
    it('"Select Variant" is a labelled group, not a <label> without control', async () => {
      await setup({ inventory: of({ sku: 'v1', stock: 5 }) });
      fixture.detectChanges();
      expect(el().querySelector('label')).toBeNull();
      const group = el().querySelector('[role="group"]') as HTMLElement;
      expect(group).not.toBeNull();
      const labelId = group.getAttribute('aria-labelledby') as string;
      expect(labelId).toBeTruthy();
      expect(el().querySelector(`#${labelId}`)?.textContent).toContain('Select Variant');
    });

    it('a failing recommendations call leaves an empty list and does not throw', async () => {
      await setup({ inventory: of({ sku: 'v1', stock: 5 }) });
      const comp = fixture.componentInstance;
      comp.recommendations.set([{ id: 'r1', name: 'R', image: '', price: 1 } as never]);
      getRecommendations.mockReturnValue(throwError(() => apiError(500, 'INTERNAL')));
      expect(() => (comp as unknown as { loadRecommendations(v: string[]): void }).loadRecommendations(['v1'])).not.toThrow();
      expect(comp.recommendations()).toEqual([]);
    });
  });

  describe('quantity N with the real CartService (review 003 #1)', () => {
    it('quantity 3 sends 3 POST /cart/items and ends with 3 units', async () => {
      await TestBed.configureTestingModule({
        imports: [RemoteEntryComponent],
        providers: [
          provideRouter([]),
          provideHttpClient(),
          provideHttpClientTesting(),
          provideTestApiBaseUrl(),
          { provide: ActivatedRoute, useValue: { data: of({ resolvedProduct: product }) } },
          { provide: ProductService, useValue: { getInventory: () => of({ sku: 'v1', stock: 5 }), getRecommendations: () => of([]) } },
        ],
      }).compileComponents();
      const http = TestBed.inject(HttpTestingController);
      const cart = TestBed.inject(CartService);
      fixture = TestBed.createComponent(RemoteEntryComponent);
      fixture.detectChanges();
      fixture.componentInstance.quantity.set(3);
      addButton().click();

      for (const units of [1, 2, 3]) {
        const r = http.expectOne((q) => q.method === 'POST' && q.url.endsWith('/cart/items'));
        expect(r.request.body).toEqual({ sku: 'v1' });
        r.flush({
          items: [{ productId: 'p1', variantId: 'v1', productName: 'Tractor', variantName: 'v1', price: 100, quantity: units, image: '' }],
          totalItems: units, subTotal: 100 * units, tax: 0, total: 100 * units,
        });
      }
      http.expectNone((q) => q.url.endsWith('/cart/items'));
      expect(cart.cartCount()).toBe(3);
      http.verify();
    });

    it('leaving the page does not drop the units still to be added', async () => {
      await TestBed.configureTestingModule({
        imports: [RemoteEntryComponent],
        providers: [
          provideRouter([]),
          provideHttpClient(),
          provideHttpClientTesting(),
          provideTestApiBaseUrl(),
          { provide: ActivatedRoute, useValue: { data: of({ resolvedProduct: product }) } },
          { provide: ProductService, useValue: { getInventory: () => of({ sku: 'v1', stock: 5 }), getRecommendations: () => of([]) } },
        ],
      }).compileComponents();
      const http = TestBed.inject(HttpTestingController);
      fixture = TestBed.createComponent(RemoteEntryComponent);
      fixture.detectChanges();
      jest.useFakeTimers(); // the «added» label resets on a 3 s timer
      fixture.componentInstance.quantity.set(3);
      addButton().click();
      fixture.destroy();

      for (let i = 0; i < 3; i++) {
        http
          .expectOne((q) => q.method === 'POST' && q.url.endsWith('/cart/items'))
          .flush({ items: [], totalItems: i + 1, subTotal: 0, tax: 0, total: 0 });
      }
      http.verify();
      jest.runOnlyPendingTimers();
      jest.useRealTimers();
    });
  });
});
