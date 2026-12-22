import { Component, signal, inject, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subject, Subscription, from } from 'rxjs';
import { concatMap, takeUntil, tap, toArray } from 'rxjs/operators';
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
  /** A 409 OUT_OF_STOCK part-way through the units: how many went in and how many did not. */
  public stockNotice = signal<{ added: number; requested: number; error: ApiError } | null>(null);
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
          this.clearNotices();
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
    this.clearNotices();
    this.loadInventory(sku);
    this.addedToCart.set(false);
    this.quantity.set(1);
  }

  public increaseQuantity(): void {
    if (this.quantity() < this.available) {
      this.quantity.update(q => q + 1);
    }
  }

  public decreaseQuantity(): void {
    if (this.quantity() > 1) {
      this.quantity.update(q => q - 1);
    }
  }

  private loadInventory(sku: string, keepCurrent = false): void {
    this.inventoryRequest?.unsubscribe(); // only the selected variant counts
    if (!keepCurrent) this.inventory.set({ kind: 'loading' }); // a refresh keeps the last stock until the new one arrives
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
    if (!sku || qty < 1 || qty > this.available) return; // never ask for more than is available
    this.isAddingToCart.set(true);
    this.clearNotices();
    let added = 0;

    from(Array.from({ length: qty }, () => sku)).pipe(
      concatMap(s => this.cartService.addToCart(s).pipe(tap(() => added++))),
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
        const apiError = toApiError(err);
        if (apiError.status === 409 && apiError.code === 'OUT_OF_STOCK') {
          // Stale stock: some units may have gone in. Say so and resync basket and stock.
          this.stockNotice.set({ added, requested: qty, error: apiError });
          this.quantity.set(1);
          this.cartService.loadCart().subscribe({ error: () => undefined });
          this.loadInventory(sku, true);
        } else {
          this.error.set(apiError);
        }
      },
    });
  }

  private clearNotices(): void {
    this.error.set(null);
    this.stockNotice.set(null);
  }

  /** Units of the selected variant that can still be added: its stock minus the ones already in the basket. */
  public get available(): number {
    const inv = this.inventory();
    if (inv.kind !== 'ready') return 0;
    const inCart = this.cartService.cart().items.find((i) => i.variantId === this.selectedVariant())?.quantity ?? 0;
    return Math.max(0, inv.stock - inCart);
  }

  public get limitLabel(): string {
    const inv = this.inventory();
    const available = this.available;
    if (inv.kind !== 'ready' || inv.stock === 0 || this.quantity() < available) return '';
    return available === 0 ? 'All available units are already in your basket' : `Only ${available} available`;
  }

  public get stockNoticeMessage(): string {
    const n = this.stockNotice();
    return n ? apiErrorMessage(n.error, { operation: 'cart-add', added: n.added, requested: n.requested, available: this.available }) : '';
  }

  public get errorMessage(): string {
    const err = this.error();
    return err ? apiErrorMessage(err, { operation: 'cart-add' }) : '';
  }

  public get canAdd(): boolean {
    return this.available > 0 && !!this.selectedVariant() && !this.isAddingToCart();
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
