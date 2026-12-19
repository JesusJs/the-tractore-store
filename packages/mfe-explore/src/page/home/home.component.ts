import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiError, CatalogService, CategoryTeaser, apiErrorMessage, toApiError } from '@the-tractor-store/shared-catalog';
import { AlertComponent } from '@the-tractor-store/ts-design-system';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterLink, AlertComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent {
  private catalogService = inject(CatalogService);

  public teasers = signal<CategoryTeaser[]>([]);
  public isLoading = signal(true);
  public error = signal<ApiError | null>(null);
  protected errorMessage = computed(() => {
    const err = this.error();
    return err ? apiErrorMessage(err) : '';
  });

  constructor() {
    this.catalogService.getHome().subscribe({
      next: (data) => {
        this.teasers.set(data.teasers);
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(toApiError(err));
        this.isLoading.set(false);
      },
    });
  }
}
