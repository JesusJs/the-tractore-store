import { Router, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MachinesComponent } from './machines.component';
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

  it('shows an alert when the cart cannot be loaded', () => {
    const ctrl = TestBed.inject(HttpTestingController);
    ctrl.match((r) => r.url.endsWith('/cart')).forEach((r) =>
      r.flush({ code: 'INTERNAL', message: 'm', traceId: 't-2' }, { status: 500, statusText: 'x' }));
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('ds-alert')?.textContent).toContain('Something went wrong on our side');
  });
});

describe('MachinesComponent errors (review 002 #1, #2)', () => {
  let fixture: ComponentFixture<MachinesComponent>;
  let ctrl: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;

  function setup(addToCart: () => Observable<unknown>) {
    TestBed.configureTestingModule({
      imports: [MachinesComponent],
      providers: [
        provideTestApiBaseUrl(),
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CartService, useValue: { loadCart: () => of({}), addToCart } },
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
