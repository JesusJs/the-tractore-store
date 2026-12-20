import { Component, ElementRef, HostListener, Injector, OnInit, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import {
  ReactiveFormsModule,
  FormGroup,
  FormControl,
  FormArray,
  Validators,
  AbstractControl,
  ValidationErrors,
  AsyncValidatorFn,
} from '@angular/forms';
import { ApiError, CartService, CatalogService, StoreLocation, apiErrorMessage, toApiError } from '@the-tractor-store/shared-catalog';
import { AlertComponent, ButtonComponent } from '@the-tractor-store/ts-design-system';
import { Observable, of } from 'rxjs';
import { delay, map, finalize } from 'rxjs/operators';

@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [CommonModule, RouterLink, ReactiveFormsModule, AlertComponent, ButtonComponent],
  templateUrl: './checkout.component.html',
  styleUrl: './checkout.component.scss',
})
export class CheckoutPageComponent implements OnInit {
  private router = inject(Router);
  private cartService = inject(CartService);
  private catalogService = inject(CatalogService);
  private injector = inject(Injector);
  private storeDialog = viewChild<ElementRef<HTMLElement>>('storeDialog');
  /** Element that opened the store dialog, to give the focus back on close (FR-014). */
  private modalTrigger: HTMLElement | null = null;

  public isModalOpen = signal(false);
  public isPlacingOrder = signal(false);
  public stores = signal<StoreLocation[]>([]);
  public error = signal<ApiError | null>(null);

  public checkoutForm = new FormGroup({
    firstName: new FormControl('', [Validators.required, Validators.minLength(2)]),
    lastName: new FormControl('', [Validators.required, Validators.minLength(2)]),
    storeId: new FormControl('', {
      validators: [Validators.required],
      asyncValidators: [this.storeIdAsyncValidator()],
      updateOn: 'change',
    }),
    extraPickups: new FormArray<FormControl>([]),
  });

  ngOnInit(): void {
    this.cartService.loadCart().subscribe({
      error: (err: unknown) => this.keepFirstError(err),
    });
    this.catalogService.getStores().subscribe({
      next: (data) => this.stores.set(data),
      error: (err: unknown) => this.keepFirstError(err),
    });
  }

  /** Several load failures in a row: keep the first one so its traceId is not lost. */
  private keepFirstError(err: unknown): void {
    this.error.update((current) => current ?? toApiError(err));
  }

  protected message(err: ApiError): string {
    return apiErrorMessage(err);
  }

  get extraPickups(): FormArray {
    return this.checkoutForm.get('extraPickups') as FormArray;
  }

  public addExtraPickup(): void {
    this.extraPickups.push(
      new FormControl('', [Validators.required, Validators.minLength(2)])
    );
  }

  public removeExtraPickup(index: number): void {
    this.extraPickups.removeAt(index);
  }

  public openModal(): void {
    this.modalTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.isModalOpen.set(true);
    afterNextRender(() => this.storeDialog()?.nativeElement.focus(), { injector: this.injector });
  }

  public closeModal(): void {
    this.isModalOpen.set(false);
    const trigger = this.modalTrigger;
    this.modalTrigger = null;
    afterNextRender(() => trigger?.focus(), { injector: this.injector });
  }

  @HostListener('document:keydown.escape')
  public onEscape(): void {
    if (this.isModalOpen()) this.closeModal();
  }

  public selectStore(storeId: string): void {
    const control = this.checkoutForm.get('storeId');
    if (control) {
      control.setValue(storeId);
      control.markAsDirty();
      control.markAsTouched();
    }
    this.closeModal();
  }

  public getSelectedStoreName(): string {
    const id = this.checkoutForm.get('storeId')?.value;
    return this.stores().find((s) => s.id === id)?.name ?? '';
  }

  private storeIdAsyncValidator(): AsyncValidatorFn {
    return (control: AbstractControl): Observable<ValidationErrors | null> => {
      if (!control.value) return of(null);
      return of(control.value).pipe(
        delay(400),
        map((val) => {
          const isValid = this.stores().some((s) => s.id === val);
          return isValid ? null : { invalidStore: true };
        })
      );
    };
  }

  public placeOrder(): void {
    if (this.checkoutForm.invalid || this.isPlacingOrder()) return;
    this.isPlacingOrder.set(true);
    this.error.set(null);

    const { firstName = '', lastName = '', storeId = '', extraPickups } = this.checkoutForm.getRawValue();

    this.cartService
      .placeOrder({
        firstName: firstName ?? '',
        lastName: lastName ?? '',
        storeId: storeId ?? '',
        extraPickups: (extraPickups as string[]) ?? [],
      })
      .pipe(
        finalize(() => this.isPlacingOrder.set(false))
      )
      .subscribe({
        next: (receipt) => {
          this.checkoutForm.markAsPristine();
          // Lines left in the basket mean the clearing after the order failed: tell `thanks`.
          const clearIncomplete = this.cartService.cartCount() > 0;
          this.router.navigate(['/mfe_checkout/thanks'], {
            queryParams: { orderId: receipt.id },
            ...(clearIncomplete ? { state: { clearIncomplete: true } } : {}),
          });
        },
        error: (err: unknown) => {
          this.error.set(toApiError(err));
        },
      });
  }
}
