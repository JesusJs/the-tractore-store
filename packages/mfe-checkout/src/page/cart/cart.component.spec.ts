import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { signal } from '@angular/core';
import { ApiError, Cart, CartService } from '@the-tractor-store/shared-catalog';
import { CartPageComponent } from './cart.component';

const cartWithItem: Cart = {
  items: [{ productId: 'p1', variantId: 'v1', productName: 'Local Tractor', variantName: 'v1', price: 10, quantity: 1, image: '' }],
  totalItems: 1, subTotal: 10, tax: 2.1, total: 12.1,
};

describe('CartPageComponent errors (US1)', () => {
  let fixture: ComponentFixture<CartPageComponent>;
  const el = () => fixture.nativeElement as HTMLElement;

  function setup(loadCart: () => Observable<unknown>, removeFromCart?: () => Observable<unknown>) {
    TestBed.configureTestingModule({
      imports: [CartPageComponent],
      providers: [
        provideRouter([]),
        { provide: CartService, useValue: { cart: signal(cartWithItem), loadCart, removeFromCart: removeFromCart ?? (() => of(cartWithItem)) } },
      ],
    });
    fixture = TestBed.createComponent(CartPageComponent);
    fixture.detectChanges();
  }

  it.each([
    [500, 'Something went wrong on our side. Please try again later.'],
    [0, 'Cannot reach the server. Check your connection and try again.'],
  ])('loadCart failing with %s shows a generic alert and keeps the local lines visible', (status, text) => {
    setup(() => throwError(() => new ApiError({ status, code: 'UNKNOWN', message: 'x', traceId: 't-3' })));
    expect(el().querySelector('ds-alert')?.textContent).toContain(text);
    expect(el().textContent).toContain('Local Tractor');
  });

  it('a failing modification shows an alert and leaves the cart unchanged', () => {
    setup(() => of(cartWithItem), () => throwError(() => new ApiError({ status: 404, code: 'VARIANT_NOT_FOUND', message: 'x', traceId: 't-4' })));
    (el().querySelector('.e_Cart__itemActions ds-button button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el().querySelector('ds-alert')?.textContent).toContain('This product or variant no longer exists.');
    expect(el().textContent).toContain('Local Tractor');
  });

  it('shows no alert when everything works', () => {
    setup(() => of(cartWithItem));
    expect(el().querySelector('ds-alert')).toBeNull();
  });
});
