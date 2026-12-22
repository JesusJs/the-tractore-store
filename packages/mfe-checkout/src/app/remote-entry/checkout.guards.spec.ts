import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup } from '@angular/forms';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { Observable } from 'rxjs';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CART_API_URL, Cart, CartService, ORDER_API_URL } from '@the-tractor-store/shared-catalog';
import { CheckoutPageComponent } from '../../page/checkout/checkout.component';
import { cartNotEmptyGuard, checkoutFormGuard } from './checkout.guards';

const route = {} as ActivatedRouteSnapshot;
const state = {} as RouterStateSnapshot;

describe('cartNotEmptyGuard (H1: the cart lives on the server)', () => {
  const CART_URL = '/api/cart';
  const withLines: Cart = {
    items: [{ productId: 'p', variantId: 'A', productName: 'T', variantName: 'A', price: 100, quantity: 1, image: '' }],
    totalItems: 1, subTotal: 100, tax: 21, total: 121,
  };
  const empty: Cart = { items: [], totalItems: 0, subTotal: 0, tax: 0, total: 0 };

  let router: Router;
  let navigate: jest.SpyInstance;
  let http: HttpTestingController;
  let cartService: CartService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CART_API_URL, useValue: CART_URL },
        { provide: ORDER_API_URL, useValue: '/api/order' },
        provideRouter([]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    cartService = TestBed.inject(CartService);
    router = TestBed.inject(Router);
    navigate = jest.spyOn(router, 'navigate'); // the guard must NOT navigate by itself any more
  });

  afterEach(() => http.verify());

  function runGuard(): { result: unknown } {
    const out: { result: unknown } = { result: undefined };
    const r = TestBed.runInInjectionContext(() => cartNotEmptyGuard(route, state)) as Observable<boolean | UrlTree>;
    r.subscribe((v) => (out.result = v));
    return out;
  }

  /** The router performs the redirect from the returned UrlTree (cancels this navigation, no imperative navigate). */
  function expectRedirectToExplore(result: unknown): void {
    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/mfe_explore');
    expect(navigate).not.toHaveBeenCalled();
  }

  it('H1: unloaded cart and a server with lines => lets the user in (no redirect on reload)', () => {
    expect(cartService.cartCount()).toBe(0); // as right after a reload
    const out = runGuard();
    http.expectOne({ method: 'GET', url: CART_URL }).flush(withLines);
    expect(out.result).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('empty server cart => returns a UrlTree to /mfe_explore', () => {
    const out = runGuard();
    http.expectOne({ method: 'GET', url: CART_URL }).flush(empty);
    expectRedirectToExplore(out.result);
  });

  it('review #10: load error => lets the user in (the page reloads the cart and shows the ds-alert)', () => {
    const out = runGuard();
    http.expectOne({ method: 'GET', url: CART_URL }).flush({ code: 'INTERNAL', message: 'x' }, { status: 500, statusText: 'x' });
    expect(out.result).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('review #10: network failure => lets the user in as well', () => {
    const out = runGuard();
    http.expectOne({ method: 'GET', url: CART_URL }).error(new ProgressEvent('error'));
    expect(out.result).toBe(true);
  });

  it('already loaded => decides without a GET', () => {
    cartService.loadCart().subscribe();
    http.expectOne({ method: 'GET', url: CART_URL }).flush(withLines);
    const out = runGuard();
    http.expectNone(CART_URL);
    expect(out.result).toBe(true);
  });
});

describe('checkoutFormGuard', () => {
  let confirmSpy: jest.SpyInstance;

  function page(dirty: boolean, placingOrder: boolean): CheckoutPageComponent {
    const checkoutForm = new FormGroup({ firstName: new FormControl('') });
    if (dirty) checkoutForm.markAsDirty();
    return { checkoutForm, isPlacingOrder: () => placingOrder } as unknown as CheckoutPageComponent;
  }

  beforeEach(() => {
    confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(false);
  });

  afterEach(() => confirmSpy.mockRestore());

  it('leaves without asking when the form is pristine', () => {
    expect(checkoutFormGuard(page(false, false), route, state, state)).toBe(true);
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it('asks before leaving a dirty form and stays if the user cancels', () => {
    expect(checkoutFormGuard(page(true, false), route, state, state)).toBe(false);
    expect(confirmSpy).toHaveBeenCalledTimes(1);
  });

  it('leaves a dirty form if the user confirms', () => {
    confirmSpy.mockReturnValue(true);
    expect(checkoutFormGuard(page(true, false), route, state, state)).toBe(true);
    expect(confirmSpy).toHaveBeenCalledTimes(1);
  });

  it('does not ask while the order is being placed', () => {
    expect(checkoutFormGuard(page(true, true), route, state, state)).toBe(true);
    expect(confirmSpy).not.toHaveBeenCalled();
  });
});
