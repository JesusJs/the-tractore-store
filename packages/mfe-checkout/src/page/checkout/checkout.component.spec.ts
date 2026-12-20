import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { ApiError, CartService, CatalogService } from '@the-tractor-store/shared-catalog';
import { CheckoutPageComponent } from './checkout.component';

const err = (status: number, code: string, traceId = 'trace-5') =>
  new ApiError({ status, code, message: 'BACKEND TEXT', traceId });

describe('CheckoutPageComponent errors (US1)', () => {
  let fixture: ComponentFixture<CheckoutPageComponent>;
  let component: CheckoutPageComponent;
  let placeOrder: jest.Mock;
  let router: Router;
  const el = () => fixture.nativeElement as HTMLElement;

  const cartCount = signal(0);

  function setup(opts: { placeOrder?: () => Observable<unknown>; loadCart?: () => Observable<unknown>; stores?: () => Observable<unknown> } = {}) {
    cartCount.set(0);
    placeOrder = jest.fn(opts.placeOrder ?? (() => of({ id: 'o1' })));
    TestBed.configureTestingModule({
      imports: [CheckoutPageComponent],
      providers: [
        provideRouter([]),
        { provide: CartService, useValue: { loadCart: opts.loadCart ?? (() => of({})), placeOrder, cartCount } },
        { provide: CatalogService, useValue: { getStores: opts.stores ?? (() => of([{ id: 's1', name: 'S', address: 'a', city: 'c', image: '' }])) } },
      ],
    });
    router = TestBed.inject(Router);
    jest.spyOn(router, 'navigate').mockResolvedValue(true);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    fixture = TestBed.createComponent(CheckoutPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function fillAndSubmit() {
    component.checkoutForm.patchValue({ firstName: 'Ann', lastName: 'Lee', storeId: 's1' });
    tick(500);
    component.placeOrder();
    fixture.detectChanges();
  }

  it.each([
    ['404 VARIANT_NOT_FOUND', err(404, 'VARIANT_NOT_FOUND'), 'This product or variant no longer exists.'],
    ['409 OUT_OF_STOCK', err(409, 'OUT_OF_STOCK'), 'Not enough stock for this item.'],
    ['500', err(500, 'UNKNOWN'), 'Something went wrong on our side. Please try again later.'],
    ['network down', err(0, 'UNKNOWN', ''), 'Cannot reach the server. Check your connection and try again.'],
  ])('placeOrder %s shows ds-alert and keeps the order unconfirmed', fakeAsync((_n: string, apiErr: ApiError, text: string) => {
    setup({ placeOrder: () => throwError(() => apiErr) });
    fillAndSubmit();

    const alert = el().querySelector('ds-alert') as HTMLElement;
    expect(alert).not.toBeNull();
    expect(alert.textContent).toContain(text);
    expect(alert.textContent).not.toContain('BACKEND TEXT');
    if (apiErr.traceId) expect(alert.textContent).toContain(`Reference: ${apiErr.traceId}`);
    expect(router.navigate).not.toHaveBeenCalled();
    expect(component.isPlacingOrder()).toBe(false);
  }));

  it('a later successful attempt clears the alert and navigates', fakeAsync(() => {
    let fail = true;
    setup({ placeOrder: () => (fail ? throwError(() => err(409, 'OUT_OF_STOCK')) : of({ id: 'o1' })) });
    fillAndSubmit();
    expect(el().querySelector('ds-alert')).not.toBeNull();

    fail = false;
    component.placeOrder();
    fixture.detectChanges();
    expect(el().querySelector('ds-alert')).toBeNull();
    expect(router.navigate).toHaveBeenCalled();
  }));

  it('409 CART_EMPTY shows the alert with its traceId and leaves the basket untouched', fakeAsync(() => {
    setup({ placeOrder: () => throwError(() => err(409, 'CART_EMPTY', 'trace-empty')) });
    cartCount.set(2);
    fillAndSubmit();
    const alert = el().querySelector('ds-alert') as HTMLElement;
    expect(alert.textContent).toContain('This action cannot be completed right now.');
    expect(alert.textContent).toContain('trace-empty');
    expect(router.navigate).not.toHaveBeenCalled();
    expect(cartCount()).toBe(2);
  }));

  describe('navigation after the receipt (H6)', () => {
    it('basket emptied: goes to thanks with the orderId and WITHOUT state', fakeAsync(() => {
      setup({ placeOrder: () => of({ id: 'o9' }) });
      cartCount.set(0);
      fillAndSubmit();
      expect(router.navigate).toHaveBeenCalledWith(['/mfe_checkout/thanks'], { queryParams: { orderId: 'o9' } });
      const extras = (router.navigate as jest.Mock).mock.calls[0][1];
      expect('state' in extras).toBe(false);
    }));

    it('lines left in the basket (clearing failed): thanks with state { clearIncomplete: true }', fakeAsync(() => {
      setup({
        placeOrder: () => {
          cartCount.set(1); // what the server still reports after the failed DELETE
          return of({ id: 'o9' });
        },
      });
      fillAndSubmit();
      expect(router.navigate).toHaveBeenCalledWith(['/mfe_checkout/thanks'], {
        queryParams: { orderId: 'o9' },
        state: { clearIncomplete: true },
      });
    }));
  });

  it('dismissing the alert clears it', fakeAsync(() => {
    setup({ placeOrder: () => throwError(() => err(500, 'UNKNOWN')) });
    fillAndSubmit();
    (el().querySelector('ds-alert button[aria-label="Dismiss"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el().querySelector('ds-alert')).toBeNull();
  }));

  it('shows an alert when stores fail to load', () => {
    setup({ stores: () => throwError(() => err(500, 'UNKNOWN')) });
    expect(el().querySelector('ds-alert')?.textContent).toContain('Something went wrong on our side');
  });

  it('shows an alert when the cart fails to load', () => {
    setup({ loadCart: () => throwError(() => err(0, 'UNKNOWN', '')) });
    expect(el().querySelector('ds-alert')?.textContent).toContain('Cannot reach the server');
  });

  it('keeps the first error when the cart and the stores both fail (review 002 #14)', () => {
    setup({
      loadCart: () => throwError(() => err(500, 'UNKNOWN', 'trace-cart')),
      stores: () => throwError(() => err(0, 'UNKNOWN', 'trace-stores')),
    });
    const text = el().querySelector('ds-alert')?.textContent ?? '';
    expect(text).toContain('trace-cart');
    expect(text).not.toContain('trace-stores');
  });

  it('happy path: a valid form with a store sends the basket order and goes to thanks with the orderId', fakeAsync(() => {
    setup({ placeOrder: () => of({ id: 'o-77' }) });
    cartCount.set(0);
    fillAndSubmit();
    expect(placeOrder).toHaveBeenCalledWith({ firstName: 'Ann', lastName: 'Lee', storeId: 's1', extraPickups: [] });
    expect(router.navigate).toHaveBeenCalledWith(['/mfe_checkout/thanks'], { queryParams: { orderId: 'o-77' } });
    expect(el().querySelector('ds-alert')).toBeNull();
  }));

  describe('modal focus (H4, FR-014)', () => {
    let trigger: HTMLButtonElement;

    const openFromButton = () => {
      setup();
      document.body.appendChild(el()); // focus only works on attached elements
      trigger = Array.from(el().querySelectorAll('ds-button button')).find((b) =>
        /choose a store/i.test(b.textContent ?? '')
      ) as HTMLButtonElement;
      trigger.focus();
      trigger.click();
      fixture.detectChanges();
      // Guard against vacuous "focus returns" tests: focus really moved away first.
      expect(document.activeElement).not.toBe(trigger);
    };

    afterEach(() => el().remove());

    it('moves focus into the dialog when it opens', () => {
      setup();
      document.body.appendChild(el());
      const btn = Array.from(el().querySelectorAll('ds-button button')).find((b) => /choose a store/i.test(b.textContent ?? '')) as HTMLButtonElement;
      btn.focus();
      btn.click();
      fixture.detectChanges();
      expect(document.activeElement).toBe(el().querySelector('[role="dialog"]'));
    });

    it('Escape returns focus to the "CHOOSE A STORE" button', () => {
      openFromButton();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      fixture.detectChanges();
      expect(document.activeElement).toBe(trigger);
    });

    it('the Close button returns focus to the trigger', () => {
      openFromButton();
      (el().querySelector('.ts-modal__close') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(document.activeElement).toBe(trigger);
    });

    it('choosing a store closes the dialog and returns focus to the trigger', () => {
      openFromButton();
      (el().querySelector('.ts-modal__item') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(el().querySelector('[role="dialog"]')).toBeNull();
      expect(document.activeElement).toBe(trigger);
    });
  });

  // US3 (T054): template accessibility
  describe('template a11y (US3)', () => {
    it('every form field has a unique id and a <label for> pointing to it (including extra pickups)', () => {
      setup();
      component.addExtraPickup();
      component.addExtraPickup();
      fixture.detectChanges();

      const inputs = Array.from(el().querySelectorAll('form input')) as HTMLInputElement[];
      expect(inputs.length).toBeGreaterThanOrEqual(5);
      const ids = inputs.map((i) => i.id);
      expect(ids.every(Boolean)).toBe(true);
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) {
        expect(el().querySelector(`label[for="${id}"]`)).not.toBeNull();
      }
    });

    it('the store overlay is a modal dialog whose items are buttons', () => {
      setup();
      component.openModal();
      fixture.detectChanges();

      const dialog = el().querySelector('[role="dialog"]') as HTMLElement;
      expect(dialog).not.toBeNull();
      expect(dialog.getAttribute('aria-modal')).toBe('true');
      const items = Array.from(el().querySelectorAll('.ts-modal__item'));
      expect(items.length).toBeGreaterThan(0);
      for (const i of items) {
        expect(i.tagName).toBe('BUTTON');
        expect(i.getAttribute('type')).toBe('button');
      }
    });

    it('Escape closes the store overlay', () => {
      setup();
      component.openModal();
      fixture.detectChanges();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      fixture.detectChanges();
      expect(component.isModalOpen()).toBe(false);
      expect(el().querySelector('[role="dialog"]')).toBeNull();
    });

    it('clicking the backdrop (a button) closes the overlay', () => {
      setup();
      component.openModal();
      fixture.detectChanges();
      (el().querySelector('.ts-modal-backdrop') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(component.isModalOpen()).toBe(false);
    });
  });
});
