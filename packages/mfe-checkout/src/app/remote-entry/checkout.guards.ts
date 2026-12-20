import { inject } from '@angular/core';
import { CanActivateFn, CanDeactivateFn, Router } from '@angular/router';
import { Observable, catchError, map, of } from 'rxjs';
import { CartService } from '@the-tractor-store/shared-catalog';
import { CheckoutPageComponent } from '../../page/checkout/checkout.component';

/**
 * The cart lives on the server, so a reload or a direct link finds it unloaded:
 * load it (sharing any request already in flight) before deciding. A load
 * error is treated as an empty cart.
 */
export const cartNotEmptyGuard: CanActivateFn = (): Observable<boolean> => {
  const cartService = inject(CartService);
  const router = inject(Router);

  return cartService.ensureLoaded().pipe(
    map((cart) => cart.totalItems > 0),
    catchError(() => of(false)),
    map((notEmpty) => {
      if (notEmpty) return true;
      // Redirect to explore page if cart is empty
      router.navigate(['/mfe_explore']);
      return false;
    })
  );
};

export const checkoutFormGuard: CanDeactivateFn<CheckoutPageComponent> = (component) => {
  // If the form has been modified (is dirty) and they haven't finished placing the order, confirm exit.
  if (component.checkoutForm.dirty && !component.isPlacingOrder()) {
    return confirm('You have unsaved changes in your checkout form. Are you sure you want to leave?');
  }
  return true;
};
