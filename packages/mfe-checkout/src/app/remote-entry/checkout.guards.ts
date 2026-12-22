import { inject } from '@angular/core';
import { CanActivateFn, CanDeactivateFn, Router, UrlTree } from '@angular/router';
import { Observable, catchError, map, of } from 'rxjs';
import { CartService } from '@the-tractor-store/shared-catalog';
import { CheckoutPageComponent } from '../../page/checkout/checkout.component';

/**
 * The cart lives on the server, so a reload or a direct link finds it unloaded:
 * load it (sharing any request already in flight) before deciding. A load
 * error does not prove the cart is empty, so the guard lets the user in: the
 * page loads the cart again and shows the error in a `ds-alert`. With an empty
 * cart it returns a `UrlTree` to explore, so the router itself redirects (no
 * imperative `navigate`).
 */
export const cartNotEmptyGuard: CanActivateFn = (): Observable<boolean | UrlTree> => {
  const cartService = inject(CartService);
  const router = inject(Router);

  return cartService.ensureLoaded().pipe(
    map((cart) => cart.totalItems > 0),
    catchError(() => of(true)),
    map((notEmpty) => notEmpty || router.createUrlTree(['/mfe_explore']))
  );
};

export const checkoutFormGuard: CanDeactivateFn<CheckoutPageComponent> = (component) => {
  // If the form has been modified (is dirty) and they haven't finished placing the order, confirm exit.
  if (component.checkoutForm.dirty && !component.isPlacingOrder()) {
    return confirm('You have unsaved changes in your checkout form. Are you sure you want to leave?');
  }
  return true;
};
