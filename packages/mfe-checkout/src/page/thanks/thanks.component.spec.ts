import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { signal } from '@angular/core';
import { ApiError, CartService } from '@the-tractor-store/shared-catalog';
import { ThanksPageComponent } from './thanks.component';

describe('ThanksPageComponent errors (review 002 #3)', () => {
  let fixture: ComponentFixture<ThanksPageComponent>;
  const el = () => fixture.nativeElement as HTMLElement;

  const count = signal(0);
  let loadCart: jest.Mock;
  const WARNING = 'Your order was placed, but some items are still in your basket.';

  /** `afterLoad` = what the server says about the basket once `loadCart()` runs. */
  function setup(getOrder: () => Observable<unknown>, orderId: string | null = 'o-1', afterLoad = 0) {
    count.set(0);
    loadCart = jest.fn(() => {
      count.set(afterLoad);
      return of({});
    });
    TestBed.configureTestingModule({
      imports: [ThanksPageComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParams: orderId ? { orderId } : {} } } },
        { provide: CartService, useValue: { getOrder, loadCart, cartCount: count } },
      ],
    });
    fixture = TestBed.createComponent(ThanksPageComponent);
    fixture.detectChanges();
  }

  it.each([
    [404, 'ORDER_NOT_FOUND', 'We could not find what you asked for.'],
    [500, 'INTERNAL', 'Something went wrong on our side. Please try again later.'],
  ])('getOrder failing with %s shows the alert with the traceId', (status, code, text) => {
    setup(() => throwError(() => new ApiError({ status, code, message: 'x', traceId: 't-order' })));
    const alert = el().querySelector('ds-alert');
    expect(alert?.textContent).toContain(text);
    expect(alert?.textContent).toContain('t-order');
    expect(el().textContent).not.toContain('Could not load order details.');
  });

  describe('incomplete basket clearing (H6/D1)', () => {
    const order = { id: 'o-1', firstName: 'A', lastName: 'B', storeId: 's', extraPickups: [], items: [], subTotal: 1, tax: 0, total: 1, placedAt: '2026-12-20T00:00:00Z', status: 'PLACED' };
    afterEach(() => history.replaceState(null, ''));

    it('state { clearIncomplete } and lines still in the basket => non-blocking notice, receipt still shown', () => {
      history.replaceState({ clearIncomplete: true }, '');
      setup(() => of(order), 'o-1', 2);
      expect(el().textContent).toContain(WARNING);
      expect(el().textContent).toContain('Thanks for your order!');
    });

    it('without that state a non-empty basket shows NO notice (new products added later)', () => {
      history.replaceState(null, '');
      setup(() => of(order), 'o-1', 3);
      expect(el().textContent).not.toContain(WARNING);
    });

    it('with the state but an empty basket after loadCart() shows no notice', () => {
      history.replaceState({ clearIncomplete: true }, '');
      setup(() => of(order), 'o-1', 0);
      expect(el().textContent).not.toContain(WARNING);
    });

    it('ngOnInit calls loadCart()', () => {
      setup(() => of(order));
      expect(loadCart).toHaveBeenCalledTimes(1);
    });
  });

  it('shows no alert without an orderId', () => {
    setup(() => of({}), null);
    expect(el().querySelector('ds-alert')).toBeNull();
  });
});
