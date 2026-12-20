import { Route } from '@angular/router';

// Same URLs as inside the shell (/mfe_checkout, /mfe_checkout/checkout, /mfe_checkout/thanks).
// Links to /mfe_explore… have no explore here and fall back to the cart (accepted limitation).
export const appRoutes: Route[] = [
  {
    path: 'mfe_checkout',
    loadChildren: () =>
      import('./remote-entry/entry.routes').then((m) => m.remoteRoutes),
  },
  { path: '', pathMatch: 'full', redirectTo: 'mfe_checkout' },
  { path: '**', redirectTo: 'mfe_checkout' },
];
