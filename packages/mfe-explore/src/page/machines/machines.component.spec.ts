import { Router, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MachinesComponent } from './machines.component';
import { signal } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { ApiError, CartService, provideTestApiBaseUrl } from '@the-tractor-store/shared-catalog';

describe('MachinesComponent', () => {
  let component: MachinesComponent;
  let fixture: ComponentFixture<MachinesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MachinesComponent],
      providers: [
        provideTestApiBaseUrl(),
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting()
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MachinesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('H2: does not load the cart itself (the header does) and shows no load notice', () => {
    const ctrl = TestBed.inject(HttpTestingController);
    ctrl.expectNone((r) => r.url.endsWith('/cart'));
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('ds-alert')).toBeNull();
  });
});

describe('MachinesComponent errors (review 002 #1, #2)', () => {
  let fixture: ComponentFixture<MachinesComponent>;
  let ctrl: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;

  const cartCount = signal(2);
  let loadCart: jest.Mock;
  let addToCartMock: jest.Mock;

  function setup(addToCart: () => Observable<unknown>) {
    loadCart = jest.fn(() => of({}));
    addToCartMock = jest.fn(addToCart);
    TestBed.configureTestingModule({
      imports: [MachinesComponent],
      providers: [
        provideTestApiBaseUrl(),
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CartService, useValue: { loadCart, addToCart: addToCartMock, cartCount } },
      ],
    });
    fixture = TestBed.createComponent(MachinesComponent);
    ctrl = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  }

  it.each([
    [404, 'VARIANT_NOT_FOUND', 'This product or variant no longer exists.'],
    [409, 'OUT_OF_STOCK', 'Not enough stock for this item.'],
  ])('add to cart failing with %s %s shows the alert with the traceId', (status, code, text) => {
    setup(() => throwError(() => new ApiError({ status, code, message: 'x', traceId: 't-add' })));
    ctrl.match((r) => r.url.includes('/categories/')).forEach((r) => r.flush({ products: [], availableFilters: [] }));
    fixture.detectChanges();
    fixture.componentInstance.onAddToCart({ id: 'p1', variant: 'v1' });
    fixture.detectChanges();
    const alert = el().querySelector('ds-alert');
    expect(alert?.textContent).toContain(text);
    expect(alert?.textContent).toContain('t-add');
  });

  it('shows an alert (not an empty grid) when the category list fails', () => {
    setup(() => of({}));
    ctrl.match((r) => r.url.includes('/categories/')).forEach((r) =>
      r.flush({ code: 'INTERNAL', message: 'm', traceId: 't-cat' }, { status: 500, statusText: 'x' }));
    fixture.detectChanges();
    const alert = el().querySelector('ds-alert');
    expect(alert?.textContent).toContain('Something went wrong on our side');
    expect(alert?.textContent).toContain('t-cat');
    expect(el().querySelector('.e_CategoryPage__spinner')).toBeNull();
  });

  describe('cart-add context only applies to add-to-basket errors (defect fix)', () => {
    const generic = 'The request could not be processed.';
    const limit = 'Your basket has reached its limit (50 different items, 99 units each).';
    const validation = () => new ApiError({ status: 400, code: 'VALIDATION_ERROR', message: 'x', traceId: 't-v' });

    it('a 400 VALIDATION_ERROR (no details) while LOADING the catalog shows the generic text, not the basket limit', () => {
      setup(() => of({}));
      ctrl.match((r) => r.url.includes('/categories/')).forEach((r) =>
        r.flush({ code: 'VALIDATION_ERROR', message: 'm', traceId: 't-v' }, { status: 400, statusText: 'x' }));
      fixture.detectChanges();
      const text = el().querySelector('ds-alert')?.textContent ?? '';
      expect(text).toContain(generic);
      expect(text).not.toContain(limit);
    });

    it('the same 400 on ADD still shows the basket limit', () => {
      setup(() => throwError(() => validation()));
      fixture.componentInstance.onAddToCart({ id: 'p1', variant: 'v1' });
      fixture.detectChanges();
      expect(el().querySelector('ds-alert')?.textContent).toContain(limit);
    });

    it('a load error after an add error goes back to the generic text', () => {
      setup(() => throwError(() => validation()));
      fixture.componentInstance.onAddToCart({ id: 'p1', variant: 'v1' });
      fixture.detectChanges();
      expect(el().querySelector('ds-alert')?.textContent).toContain(limit);
      fixture.componentInstance.onAddToCart({ id: 'p1', variant: 'v1' }); // still an add error
      fixture.componentInstance.setFilter('classics');
      ctrl.match((r) => r.url.includes('/categories/')).forEach((r) =>
        r.flush({ code: 'VALIDATION_ERROR', message: 'm' }, { status: 400, statusText: 'x' }));
      fixture.detectChanges();
      expect(el().querySelector('ds-alert')?.textContent).not.toContain(limit);
    });
  });

  describe('add-to-basket errors from the card (US3)', () => {
    const add = (variant = 'v1') => {
      fixture.componentInstance.onAddToCart({ id: 'p1', variant });
      fixture.detectChanges();
    };
    const apiErr = (status: number, code: string, traceId = 't-add') => new ApiError({ status, code, message: 'BACKEND TEXT', traceId });

    it('409 OUT_OF_STOCK: out-of-stock alert with traceId, counter untouched, no backend text', () => {
      setup(() => throwError(() => apiErr(409, 'OUT_OF_STOCK')));
      add();
      const alert = el().querySelector('ds-alert') as HTMLElement;
      expect(alert.textContent).toContain('Not enough stock for this item.');
      expect(alert.textContent).toContain('Reference: t-add');
      expect(alert.textContent).not.toContain('BACKEND TEXT');
      expect(cartCount()).toBe(2);
    });

    it('404 VARIANT_NOT_FOUND: variant-does-not-exist alert', () => {
      setup(() => throwError(() => apiErr(404, 'VARIANT_NOT_FOUND')));
      add();
      expect(el().querySelector('ds-alert')?.textContent).toContain('This product or variant no longer exists.');
    });

    it('400 without details: basket-limit text (cart-add context)', () => {
      setup(() => throwError(() => apiErr(400, 'VALIDATION_ERROR')));
      add();
      expect(el().querySelector('ds-alert')?.textContent).toContain('Your basket has reached its limit (50 different items, 99 units each).');
    });

    it('the ✕ button removes the alert', () => {
      setup(() => throwError(() => apiErr(409, 'OUT_OF_STOCK')));
      add();
      (el().querySelector('ds-alert button[aria-label="Dismiss"]') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(el().querySelector('ds-alert')).toBeNull();
    });

    it('a later successful add removes the alert', () => {
      let fail = true;
      setup(() => (fail ? throwError(() => apiErr(409, 'OUT_OF_STOCK')) : of({})));
      add();
      expect(el().querySelector('ds-alert')).not.toBeNull();
      fail = false;
      add('v2');
      expect(el().querySelector('ds-alert')).toBeNull();
    });

    it('H2: the component never calls loadCart()', () => {
      setup(() => of({}));
      add();
      expect(loadCart).not.toHaveBeenCalled();
    });
  });
});

describe('MachinesComponent repeated clicks (US3, H3)', () => {
  it('several clicks on the same SKU do not duplicate in-flight requests', () => {
    TestBed.configureTestingModule({
      imports: [MachinesComponent],
      providers: [provideTestApiBaseUrl(), provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(MachinesComponent);
    const ctrl = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    fixture.componentInstance.onAddToCart({ id: 'p1', variant: 'AU-07-YE' });
    fixture.componentInstance.onAddToCart({ id: 'p1', variant: 'AU-07-YE' });
    fixture.componentInstance.onAddToCart({ id: 'p1', variant: 'AU-07-YE' });
    const posts = ctrl.match((r) => r.method === 'POST' && r.url.endsWith('/cart/items'));
    expect(posts).toHaveLength(1);
    posts.forEach((r) => r.flush({ items: [], totalItems: 1, subTotal: 0, tax: 0, total: 0 }));
    ctrl.match(() => true);
  });
});

describe('MachinesComponent when the filter changes', () => {
  let fixture: ComponentFixture<MachinesComponent>;
  let ctrl: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;
  const request = (filter: string) => ctrl.expectOne((r) => r.url.endsWith(`/categories/${filter}`));
  const goTo = (filter: string) => TestBed.inject(Router).navigate([], { queryParams: { filter } });
  const listing = (id: string) => ({
    products: [{ id, name: id, brand: 'B', price: 10, image: '', variants: ['v1'], description: 'd' }],
    availableFilters: ['all', 'classics'],
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [MachinesComponent],
      providers: [
        provideTestApiBaseUrl(),
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CartService, useValue: { loadCart: () => of({}) } },
      ],
    });
    fixture = TestBed.createComponent(MachinesComponent);
    ctrl = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => ctrl.verify());

  it('a listing that loads clears the alert of the previous one', async () => {
    request('all').flush({ code: 'INTERNAL', message: 'm' }, { status: 500, statusText: 'x' });
    fixture.detectChanges();
    expect(el().querySelector('ds-alert')).not.toBeNull();

    await goTo('classics');
    request('classic').flush(listing('c1'));
    fixture.detectChanges();

    expect(el().querySelectorAll('ds-product-card')).toHaveLength(1);
    expect(el().querySelector('ds-alert')).toBeNull();
  });

  it('only the last filter counts: the previous request is cancelled', async () => {
    const previous = request('all');
    await goTo('classics');
    expect(previous.cancelled).toBe(true);
    request('classic').flush(listing('c1'));
    expect(fixture.componentInstance.products()[0].id).toBe('c1');
  });

  it('leaving the page cancels the request in flight', () => {
    const pending = request('all');
    fixture.destroy();
    expect(pending.cancelled).toBe(true);
  });
});
