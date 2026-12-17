import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup } from '@angular/forms';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot } from '@angular/router';
import { CartService } from '@the-tractor-store/shared-catalog';
import { CheckoutPageComponent } from '../../page/checkout/checkout.component';
import { cartNotEmptyGuard, checkoutFormGuard } from './checkout.guards';

const route = {} as ActivatedRouteSnapshot;
const state = {} as RouterStateSnapshot;

describe('cartNotEmptyGuard', () => {
  function runGuard(cartCount: number) {
    const navigate = jest.fn();
    TestBed.configureTestingModule({
      providers: [
        { provide: CartService, useValue: { cartCount: () => cartCount } },
        { provide: Router, useValue: { navigate } },
      ],
    });
    const result = TestBed.runInInjectionContext(() => cartNotEmptyGuard(route, state));
    return { result, navigate };
  }

  it('lets the user in when the cart has one item', () => {
    const { result, navigate } = runGuard(1);
    expect(result).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('redirects to explore when the cart is empty', () => {
    const { result, navigate } = runGuard(0);
    expect(result).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/mfe_explore']);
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
