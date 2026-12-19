import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiError, CatalogService, StoreLocation, apiErrorMessage, toApiError } from '@the-tractor-store/shared-catalog';
import { AlertComponent } from '@the-tractor-store/ts-design-system';

@Component({
  selector: 'app-stores',
  standalone: true,
  imports: [CommonModule, AlertComponent],
  templateUrl: './stores.component.html',
  styleUrl: './stores.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StoresComponent {
  private catalogService = inject(CatalogService);

  public stores = signal<StoreLocation[]>([]);
  public isLoading = signal(true);
  public error = signal<ApiError | null>(null);

  protected errorMessage = computed(() => {
    const err = this.error();
    return err ? apiErrorMessage(err) : '';
  });

  constructor() {
    this.catalogService.getStores().subscribe({
      next: (data) => {
        this.stores.set(data);
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(toApiError(err));
        this.isLoading.set(false);
      },
    });
  }
}
