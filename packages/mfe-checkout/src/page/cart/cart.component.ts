import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { ApiError, CartItem, CartService, apiErrorMessage, toApiError } from '@the-tractor-store/shared-catalog';
import { AlertComponent, ButtonComponent } from '@the-tractor-store/ts-design-system';

@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [CommonModule, AlertComponent, ButtonComponent],
  templateUrl: './cart.component.html',
  styleUrl: './cart.component.scss',
})
export class CartPageComponent implements OnInit {
  protected cartService = inject(CartService);
  private router = inject(Router);

  public isLoading = signal(true);
  public error = signal<ApiError | null>(null);
  public removingSkus = signal<Set<string>>(new Set());

  ngOnInit(): void {
    this.cartService.loadCart().subscribe({
      next: () => this.isLoading.set(false),
      error: (err: unknown) => {
        // Non-blocking: the last server cart stays visible under the alert.
        this.error.set(toApiError(err));
        this.isLoading.set(false);
      },
    });
  }

  protected message(err: ApiError): string {
    return apiErrorMessage(err);
  }

  public removeItem(sku: string): void {
    const set = new Set(this.removingSkus());
    set.add(sku);
    this.removingSkus.set(set);

    this.error.set(null);
    this.cartService.removeFromCart(sku).subscribe({
      next: () => {
        const updated = new Set(this.removingSkus());
        updated.delete(sku);
        this.removingSkus.set(updated);
      },
      error: (err: unknown) => {
        const updated = new Set(this.removingSkus());
        updated.delete(sku);
        this.removingSkus.set(updated);
        this.error.set(toApiError(err));
      },
    });
  }

  public goToCheckout(): void {
    this.router.navigate(['/mfe_checkout/checkout']);
  }

  public continueShopping(): void {
    this.router.navigate(['/mfe_explore/machines']);
  }

  public formatPrice(price: number): string {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(price);
  }

  public trackBySku(_: number, item: CartItem): string {
    return item.variantId;
  }

  public isRemoving(sku: string): boolean {
    return this.removingSkus().has(sku);
  }
}
