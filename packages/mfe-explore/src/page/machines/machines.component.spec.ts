import { Router, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MachinesComponent } from './machines.component';
import { provideTestApiBaseUrl } from '@the-tractor-store/shared-catalog';

// Adding to the basket lives in decide (guide, Session 1, Phase 9, Tractor Store milestone); explore only lists products.
describe('MachinesComponent', () => {
  let fixture: ComponentFixture<MachinesComponent>;
  let ctrl: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;
  const categories = () => ctrl.match((r) => r.url.includes('/categories/'));

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MachinesComponent],
      providers: [provideTestApiBaseUrl(), provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    fixture = TestBed.createComponent(MachinesComponent);
    ctrl = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('does not touch the basket: no cart request, no add handler, no add button in the cards', () => {
    const products = [{ id: 'p1', name: 'T1', brand: 'B', price: 10, image: '', variants: ['v1'], description: 'd' }];
    categories().forEach((r) => r.flush({ products, availableFilters: ['all'] }));
    fixture.detectChanges();
    ctrl.expectNone((r) => r.url.endsWith('/cart') || r.url.includes('/cart/'));
    expect(el().querySelectorAll('ds-product-card')).toHaveLength(1);
    expect(el().querySelectorAll('ds-product-card button')).toHaveLength(0);
    expect(Object.getOwnPropertyNames(MachinesComponent.prototype)).not.toContain('onAddToCart');
  });

  it('shows an alert (not an empty grid) when the category list fails', () => {
    categories().forEach((r) =>
      r.flush({ code: 'INTERNAL', message: 'm', traceId: 't-cat' }, { status: 500, statusText: 'x' }));
    fixture.detectChanges();
    const alert = el().querySelector('ds-alert');
    expect(alert?.textContent).toContain('Something went wrong on our side');
    expect(alert?.textContent).toContain('t-cat');
    expect(el().querySelector('.e_CategoryPage__spinner')).toBeNull();
  });

  it('a 400 VALIDATION_ERROR while loading the catalog shows the generic text (never the basket-limit one)', () => {
    categories().forEach((r) =>
      r.flush({ code: 'VALIDATION_ERROR', message: 'm', traceId: 't-v' }, { status: 400, statusText: 'x' }));
    fixture.detectChanges();
    const text = el().querySelector('ds-alert')?.textContent ?? '';
    expect(text).toContain('The request could not be processed.');
    expect(text).not.toContain('basket');
  });

  it('dismissing the alert clears it', () => {
    categories().forEach((r) => r.flush({ code: 'INTERNAL', message: 'm' }, { status: 500, statusText: 'x' }));
    fixture.detectChanges();
    (el().querySelector('ds-alert button[aria-label="Dismiss"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el().querySelector('ds-alert')).toBeNull();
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
