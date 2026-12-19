import { provideRouter } from '@angular/router';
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
