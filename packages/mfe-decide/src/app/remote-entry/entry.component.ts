import { Component, signal, inject, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subject, Subscription, from } from 'rxjs';
import { concatMap, takeUntil, toArray } from 'rxjs/operators';
import {
  CartService,
  ProductService,
  ProductDetail,
  Recommendation,
  ApiError,
  toApiError,
  apiErrorMessage,
} from '@the-tractor-store/shared-catalog';
import {
  AlertComponent,
  ButtonComponent,
  VariantOptionComponent,
} from '@the-tractor-store/ts-design-system';

type Availability =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ready'; stock: number };

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink, AlertComponent, ButtonComponent, VariantOptionComponent],
  selector: 'app-mfe-decide-entry',
  templateUrl: 'entry.component.html',
  styleUrl: 'entry.component.scss',
})
export class RemoteEntryComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  protected cartService = inject(CartService);
  private productService = inject(ProductService);
  private destroy$ = new Subject<void>();
  private inventoryRequest?: Subscription;
  private recommendationsRequest?: Subscription;

  public product = signal<ProductDetail | null>(null);
  public selectedVariant = signal<string>('');
  public inventory = signal<Availability>({ kind: 'loading' });
  public error = signal<ApiError | null>(null);
  public recommendations = signal<Recommendation[]>([]);
  public isAddingToCart = signal(false);
  public addedToCart = signal(false);
  public quantity = signal<number>(1);

  ngOnInit(): void {
    this.route.data
      .pipe(takeUntil(this.destroy$))
      .subscribe(({ resolvedProduct }) => {
        if (resolvedProduct) {
          this.product.set(resolvedProduct);
          this.error.set(null);
          // Pre-select first variant or use product ID as SKU
          const firstVariant = resolvedProduct.variants?.[0] ?? resolvedProduct.id;
          this.selectedVariant.set(firstVariant);
          if (firstVariant) {
            this.loadInventory(firstVariant);
          }
          this.quantity.set(1);
          this.addedToCart.set(false);
          // Load recommendations
          this.loadRecommendations(resolvedProduct.variants);
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  public onVariantSelected(sku: string): void {
    this.selectedVariant.set(sku);
    this.error.set(null);
    this.loadInventory(sku);
    this.addedToCart.set(false);
    this.quantity.set(1);
  }

  public increaseQuantity(): void {
    this.quantity.update(q => q + 1);
  }

  public decreaseQuantity(): void {
    if (this.quantity() > 1) {
      this.quantity.update(q => q - 1);
    }
  }

  private loadInventory(sku: string): void {
    this.inventoryRequest?.unsubscribe(); // only the selected variant counts
    this.inventory.set({ kind: 'loading' });
    this.inventoryRequest = this.productService.getInventory(sku)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (inv) => this.inventory.set({ kind: 'ready', stock: inv.stock }),
        error: () => this.inventory.set({ kind: 'error' }),
      });
  }

  private loadRecommendations(variants: string[]): void {
    this.recommendationsRequest?.unsubscribe(); // only the product on screen counts
    this.recommendationsRequest = this.productService.getRecommendations(variants)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (recs) => this.recommendations.set(recs),
        error: () => this.recommendations.set([]),
      });
  }

  public addToCart(): void {
    const sku = this.selectedVariant();
    const qty = this.quantity();
    if (!sku || qty < 1) return;
    this.isAddingToCart.set(true);
    this.error.set(null);

    from(Array.from({ length: qty }, () => sku)).pipe(
      concatMap(s => this.cartService.addToCart(s)),
      toArray()
      // No takeUntil: leaving the page must not drop the units still to be added.
    ).subscribe({
      next: () => {
        this.isAddingToCart.set(false);
        this.addedToCart.set(true);
        this.quantity.set(1);
        setTimeout(() => this.addedToCart.set(false), 3000);
      },
      error: (err: unknown) => {
        this.isAddingToCart.set(false);
        this.error.set(toApiError(err));
      },
    });
  }

  public get errorMessage(): string {
    const err = this.error();
    return err ? apiErrorMessage(err, { operation: 'cart-add' }) : '';
  }

  public get canAdd(): boolean {
    const inv = this.inventory();
    return inv.kind === 'ready' && inv.stock > 0 && !!this.selectedVariant() && !this.isAddingToCart();
  }

  public get stockLabel(): string {
    const inv = this.inventory();
    if (inv.kind === 'loading') return 'Checking stock…';
    if (inv.kind === 'error') return 'Availability unavailable';
    return inv.stock > 0 ? `${inv.stock} in stock – free shipping` : 'Out of stock';
  }

  public get isOutOfStock(): boolean {
    const inv = this.inventory();
    return inv.kind === 'ready' && inv.stock === 0;
  }

  public formatPrice(price: number): string {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(price);
  }
}
