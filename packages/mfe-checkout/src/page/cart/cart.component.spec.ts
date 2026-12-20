import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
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

  it('shows a loading state until the cart arrives, never a blank page', () => {
    const load$ = new Subject<unknown>();
    setup(() => load$);
    expect(el().querySelector('.e_Cart__spinner')).not.toBeNull();
    expect(el().textContent).not.toContain('Your basket is empty.');
    load$.next(cartWithItem);
    load$.complete();
    fixture.detectChanges();
    expect(el().querySelector('.e_Cart__spinner')).toBeNull();
    expect(el().textContent).toContain('Local Tractor');
  });

  it('shows price, subtotal, tax and total exactly as the server sent them (no client arithmetic)', () => {
    const server: Cart = {
      items: [{ productId: 'p', variantId: 'AU-07-YE', productName: 'Yellow', variantName: 'AU-07-YE', price: 5000, quantity: 2, image: '' }],
      totalItems: 2, subTotal: 12345.67, tax: 2592.59, total: 14938.26,
    };
    TestBed.configureTestingModule({
      imports: [CartPageComponent],
      providers: [provideRouter([]), { provide: CartService, useValue: { cart: signal(server), loadCart: () => of(server), removeFromCart: () => of(server) } }],
    });
    fixture = TestBed.createComponent(CartPageComponent);
    fixture.detectChanges();
    const text = el().textContent ?? '';
    expect(text).toContain('$5,000.00');
    expect(text).toContain('$12,345.67');
    expect(text).toContain('$2,592.59');
    expect(text).toContain('$14,938.26');
    expect(text).not.toContain('$10,000.00'); // price * quantity is not computed on the client
  });

  it('labels the price column "Unit price" next to the quantity on every line', () => {
    setup(() => of(cartWithItem));
    const line = el().querySelector('.e_Cart__item') as HTMLElement;
    expect(line.querySelector('.e_Cart__itemQty')?.textContent).toContain('Qty: 1');
    const price = line.querySelector('.e_Cart__itemPrice') as HTMLElement;
    expect(price.textContent).toContain('Unit price');
    expect(price.textContent).toContain('$10.00');
  });

  it('an empty cart caused by a load error shows the empty state plus a non-blocking alert', () => {
    TestBed.configureTestingModule({
      imports: [CartPageComponent],
      providers: [
        provideRouter([]),
        { provide: CartService, useValue: { cart: signal<Cart>({ items: [], totalItems: 0, subTotal: 0, tax: 0, total: 0 }), loadCart: () => throwError(() => new ApiError({ status: 500, code: 'INTERNAL', message: 'x', traceId: 't-e' })), removeFromCart: () => of({}) } },
      ],
    });
    fixture = TestBed.createComponent(CartPageComponent);
    fixture.detectChanges();
    expect(el().textContent).toContain('Your basket is empty.');
    expect(el().querySelector('ds-alert')?.textContent).toContain('t-e');
  });

  it('removing one line keeps the others', () => {
    const two: Cart = { ...cartWithItem, items: [...cartWithItem.items, { ...cartWithItem.items[0], variantId: 'v2', productName: 'Second' }], totalItems: 2 };
    const after: Cart = { ...cartWithItem };
    const cart = signal(two);
    const remove = jest.fn(() => {
      cart.set(after);
      return of(after);
    });
    TestBed.configureTestingModule({
      imports: [CartPageComponent],
      providers: [provideRouter([]), { provide: CartService, useValue: { cart, loadCart: () => of(two), removeFromCart: remove } }],
    });
    fixture = TestBed.createComponent(CartPageComponent);
    fixture.detectChanges();
    const buttons = el().querySelectorAll('.e_Cart__itemActions ds-button button');
    (buttons[1] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(remove).toHaveBeenCalledWith('v2');
    expect(el().textContent).toContain('Local Tractor');
    expect(el().textContent).not.toContain('Second');
  });

  it('removing a SKU the server no longer has (200, unchanged) shows no alert', () => {
    setup(() => of(cartWithItem), () => of(cartWithItem));
    (el().querySelector('.e_Cart__itemActions ds-button button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el().querySelector('ds-alert')).toBeNull();
    expect(el().textContent).toContain('Local Tractor');
  });

  it('shows no alert when everything works', () => {
    setup(() => of(cartWithItem));
    expect(el().querySelector('ds-alert')).toBeNull();
  });
});
