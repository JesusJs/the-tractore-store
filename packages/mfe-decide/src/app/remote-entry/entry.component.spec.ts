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
  let getRecommendations: jest.Mock;
  const el = () => fixture.nativeElement as HTMLElement;
  const addButton = () =>
    Array.from(el().querySelectorAll('ds-button button')).find((b) => /basket|adding/i.test(b.textContent ?? '')) as HTMLButtonElement;

  async function setup(opts: { inventory: Observable<{ sku: string; stock: number }>; add?: jest.Mock; data?: Observable<unknown> }) {
    inventory$ = opts.inventory;
    getRecommendations = jest.fn(() => of([]));
    addToCart = opts.add ?? jest.fn(() => of({ items: [], totalItems: 1, subTotal: 0, tax: 0, total: 0 }));
    await TestBed.configureTestingModule({
      imports: [RemoteEntryComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { data: opts.data ?? of({ resolvedProduct: product }) } },
        { provide: ProductService, useValue: { getInventory: () => inventory$, getRecommendations } },
        { provide: CartService, useValue: { addToCart, cartCount: () => 0 } },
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
      [409, 'OUT_OF_STOCK', 'Not enough stock for this item.'],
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

    it('quantity N with a failure part-way: stops there, shows the alert, keeps what the server accepted', async () => {
      const add = jest
        .fn()
        .mockReturnValueOnce(of({ items: [], totalItems: 1, subTotal: 0, tax: 0, total: 0 }))
        .mockReturnValueOnce(throwError(() => apiError(409, 'OUT_OF_STOCK')))
        .mockReturnValue(of({}));
      await setup({ inventory: of({ sku: 'v1', stock: 5 }), add });
      fixture.detectChanges();
      fixture.componentInstance.quantity.set(3);
      addButton().click();
      fixture.detectChanges();
      expect(add).toHaveBeenCalledTimes(2); // concatMap stops at the first error
      expect(el().querySelector('ds-alert')?.textContent).toContain('Not enough stock for this item.');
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
