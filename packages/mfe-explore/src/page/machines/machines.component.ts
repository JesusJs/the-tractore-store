import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, signal, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { ApiError, CatalogService, CartService, apiErrorMessage, toApiError } from '@the-tractor-store/shared-catalog';
import { Tractor } from '@the-tractor-store/shared-catalog';
import { AlertComponent, ProductCardComponent, ButtonComponent } from '@the-tractor-store/ts-design-system';

@Component({
  selector: 'app-machines',
  standalone: true,
  imports: [CommonModule, RouterLink, AlertComponent, ProductCardComponent, ButtonComponent],
  templateUrl: './machines.component.html',
  styleUrl: './machines.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MachinesComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private catalogService = inject(CatalogService);
  private cartService = inject(CartService);
  private destroyRef = inject(DestroyRef);
  private categoryRequest?: Subscription;

  public products = signal<Tractor[]>([]);
  public availableFilters = signal<string[]>(['all', 'classics', 'autonomous']);
  public selectedFilter = signal<string>('all');
  public isLoading = signal(true);
  public error = signal<ApiError | null>(null);
  protected errorMessage = computed(() => {
    const err = this.error();
    return err ? apiErrorMessage(err) : '';
  });

  public readonly pageTitle = () => {
    const f = this.selectedFilter();
    if (f === 'classics') return 'Classic Tractors';
    if (f === 'autonomous') return 'Autonomous Tractors';
    return 'All Tractors';
  };

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      const filter = params['filter'] || 'all';
      this.selectedFilter.set(filter);
      this.loadCategory(filter);
    });

    // Also load the cart so the guard works
    this.cartService.loadCart().subscribe({
      error: (err: unknown) => this.error.set(toApiError(err)),
    });
  }

  private loadCategory(filter: string): void {
    this.categoryRequest?.unsubscribe(); // only the last filter counts
    this.isLoading.set(true);
    this.error.set(null);
    this.categoryRequest = this.catalogService.getCategory(filter).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.products.set(data.products);
        this.availableFilters.set(data.availableFilters);
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(toApiError(err));
        this.isLoading.set(false);
      },
    });
  }

  public setFilter(filter: string): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { filter },
      queryParamsHandling: 'merge',
    });
  }

  public onAddToCart(event: { id: string; variant: string }): void {
    this.cartService.addToCart(event.variant).subscribe({
      error: (err: unknown) => this.error.set(toApiError(err)),
    });
  }
}
