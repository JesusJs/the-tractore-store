import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Location } from '@angular/common';
import { Route, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { CartService } from '@the-tractor-store/shared-catalog';
import { appRoutes } from './app.routes';
import { remoteRoutes } from './remote-entry/entry.routes';

// Standalone boot of mfe_checkout: same URLs as inside the shell (contracts/checkout-standalone.md).
describe('mfe-checkout standalone routes', () => {
  const empty = { items: [], totalItems: 0, subTotal: 0, tax: 0, total: 0 };

  it('mounts remoteRoutes (cart "", checkout, thanks) under mfe_checkout', async () => {
    const mount = appRoutes.find((r) => r.path === 'mfe_checkout') as Route;
    expect(mount).toBeDefined();
    const children = await (mount.loadChildren as () => Promise<Route[]>)();
    expect(children).toBe(remoteRoutes);
    expect(children.map((r) => r.path)).toEqual(['', 'checkout', 'thanks']);
  });

  it('"" (exact) and "**" redirect to mfe_checkout', () => {
    const root = appRoutes.find((r) => r.path === '') as Route;
    expect(root).toMatchObject({ pathMatch: 'full', redirectTo: 'mfe_checkout' });
    const wildcard = appRoutes.find((r) => r.path === '**') as Route;
    expect(wildcard).toMatchObject({ redirectTo: 'mfe_checkout' });
  });

  describe('navigation', () => {
    beforeEach(() => {
      TestBed.configureTestingModule({
        providers: [
          provideRouter(appRoutes),
          { provide: CartService, useValue: { cart: signal(empty), loadCart: () => of(empty), removeFromCart: () => of(empty) } },
        ],
      });
    });

    it.each([['/'], ['/nowhere'], ['/mfe_explore/machines']])('%s ends on /mfe_checkout (the cart)', async (url) => {
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl(url);
      expect(TestBed.inject(Location).path()).toBe('/mfe_checkout');
      expect((harness.routeNativeElement as HTMLElement).textContent).toContain('Your Basket');
    });
  });
});
