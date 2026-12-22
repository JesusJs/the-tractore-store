import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/**
 * Root of the standalone boot of `mfe_checkout` only. It hosts the same routes
 * the shell loads from `./Routes`, so there is a single checkout implementation.
 */
@Component({
  selector: 'app-mfe-checkout-entry',
  standalone: true,
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
export class AppComponent {}
