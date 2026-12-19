import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { ApiError, CartService, CatalogService } from '@the-tractor-store/shared-catalog';
import { CheckoutPageComponent } from './checkout.component';

const err = (status: number, code: string, traceId = 'trace-5') =>
  new ApiError({ status, code, message: 'BACKEND TEXT', traceId });

describe('CheckoutPageComponent errors (US1)', () => {
  let fixture: ComponentFixture<CheckoutPageComponent>;
  let component: CheckoutPageComponent;
  let placeOrder: jest.Mock;
  let router: Router;
  const el = () => fixture.nativeElement as HTMLElement;

  function setup(opts: { placeOrder?: () => Observable<unknown>; loadCart?: () => Observable<unknown>; stores?: () => Observable<unknown> } = {}) {
    placeOrder = jest.fn(opts.placeOrder ?? (() => of({ id: 'o1' })));
    TestBed.configureTestingModule({
      imports: [CheckoutPageComponent],
      providers: [
        provideRouter([]),
        { provide: CartService, useValue: { loadCart: opts.loadCart ?? (() => of({})), placeOrder } },
        { provide: CatalogService, useValue: { getStores: opts.stores ?? (() => of([{ id: 's1', name: 'S', address: 'a', city: 'c', image: '' }])) } },
      ],
    });
    router = TestBed.inject(Router);
    jest.spyOn(router, 'navigate').mockResolvedValue(true);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    fixture = TestBed.createComponent(CheckoutPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function fillAndSubmit() {
    component.checkoutForm.patchValue({ firstName: 'Ann', lastName: 'Lee', storeId: 's1' });
    tick(500);
    component.placeOrder();
    fixture.detectChanges();
  }

  it.each([
    ['404 VARIANT_NOT_FOUND', err(404, 'VARIANT_NOT_FOUND'), 'This product or variant no longer exists.'],
    ['409 OUT_OF_STOCK', err(409, 'OUT_OF_STOCK'), 'Not enough stock for this item.'],
    ['500', err(500, 'UNKNOWN'), 'Something went wrong on our side. Please try again later.'],
    ['network down', err(0, 'UNKNOWN', ''), 'Cannot reach the server. Check your connection and try again.'],
  ])('placeOrder %s shows ds-alert and keeps the order unconfirmed', fakeAsync((_n: string, apiErr: ApiError, text: string) => {
    setup({ placeOrder: () => throwError(() => apiErr) });
    fillAndSubmit();

    const alert = el().querySelector('ds-alert') as HTMLElement;
    expect(alert).not.toBeNull();
    expect(alert.textContent).toContain(text);
    expect(alert.textContent).not.toContain('BACKEND TEXT');
    if (apiErr.traceId) expect(alert.textContent).toContain(`Reference: ${apiErr.traceId}`);
    expect(router.navigate).not.toHaveBeenCalled();
    expect(component.isPlacingOrder()).toBe(false);
  }));

  it('a later successful attempt clears the alert and navigates', fakeAsync(() => {
    let fail = true;
    setup({ placeOrder: () => (fail ? throwError(() => err(409, 'OUT_OF_STOCK')) : of({ id: 'o1' })) });
    fillAndSubmit();
    expect(el().querySelector('ds-alert')).not.toBeNull();

    fail = false;
    component.placeOrder();
    fixture.detectChanges();
    expect(el().querySelector('ds-alert')).toBeNull();
    expect(router.navigate).toHaveBeenCalled();
  }));

  it('dismissing the alert clears it', fakeAsync(() => {
    setup({ placeOrder: () => throwError(() => err(500, 'UNKNOWN')) });
    fillAndSubmit();
    (el().querySelector('ds-alert button[aria-label="Dismiss"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el().querySelector('ds-alert')).toBeNull();
  }));

  it('shows an alert when stores fail to load', () => {
    setup({ stores: () => throwError(() => err(500, 'UNKNOWN')) });
    expect(el().querySelector('ds-alert')?.textContent).toContain('Something went wrong on our side');
  });

  it('shows an alert when the cart fails to load', () => {
    setup({ loadCart: () => throwError(() => err(0, 'UNKNOWN', '')) });
    expect(el().querySelector('ds-alert')?.textContent).toContain('Cannot reach the server');
  });
});
