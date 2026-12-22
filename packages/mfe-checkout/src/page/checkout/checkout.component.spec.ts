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

  // Manual finding H-M2: the store is chosen only from the modal; no editable "Store ID" field
  describe('store chosen only from the modal (H-M2)', () => {
    const storeControl = () => component.checkoutForm.get('storeId') as import('@angular/forms').FormControl;
    const chooseButton = () =>
      Array.from(el().querySelectorAll('ds-button button')).find((b) => /choose a store/i.test(b.textContent ?? '')) as HTMLButtonElement;
    const stores = [
      { id: 's1', name: 'Medellín Centro', address: 'a', city: 'c', image: '' },
      { id: 's2', name: 'Bogotá Norte', address: 'b', city: 'd', image: '' },
    ];

    it('has no "Store ID" text, label or editable input in the view', () => {
      setup({ stores: () => of(stores) });
      expect(el().textContent).not.toMatch(/store id/i);
      expect(el().querySelector('#checkout-store-id')).toBeNull();
      expect(el().querySelector('[formcontrolname="storeId"]')).toBeNull();
      expect(el().querySelector('label[for="checkout-store-id"]')).toBeNull();
    });

    it('the value lives only in the FormControl and is required', () => {
      setup({ stores: () => of(stores) });
      expect(storeControl().value).toBe('');
      expect(storeControl().hasError('required')).toBe(true);
      expect(component.checkoutForm.invalid).toBe(true);
    });

    it('choosing a store from the modal sets the control, is valid at once, and shows the store name (not its id)', () => {
      setup({ stores: () => of(stores) });
      chooseButton().click();
      fixture.detectChanges();
      (el().querySelectorAll('.ts-modal__item')[1] as HTMLButtonElement).click();
      fixture.detectChanges();

      expect(storeControl().value).toBe('s2');
      expect(storeControl().valid).toBe(true); // no async check to wait for
      expect(storeControl().pending).toBe(false);
      const shown = el().querySelector('.e_Checkout__selectedStore')?.textContent ?? '';
      expect(shown).toContain('Bogotá Norte');
      expect(shown).not.toContain('s2');
      expect(el().textContent).not.toContain('Choose a store.');
      expect(el().querySelector('input[value="s2"]')).toBeNull();
    });

    it('no error is shown before the person has tried to choose', () => {
      setup({ stores: () => of(stores) });
      expect(el().querySelector('.e_Checkout__error')).toBeNull();
    });

    it('closing the modal without choosing shows "Choose a store"', () => {
      setup({ stores: () => of(stores) });
      chooseButton().click();
      fixture.detectChanges();
      (el().querySelector('.ts-modal__close') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(el().querySelector('.e_Checkout__error')?.textContent).toContain('Choose a store');
      expect(component.checkoutForm.invalid).toBe(true);
    });

    it('choosing a store after the error removes it', () => {
      setup({ stores: () => of(stores) });
      chooseButton().click();
      fixture.detectChanges();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      fixture.detectChanges();
      expect(el().textContent).toContain('Choose a store');
      chooseButton().click();
      fixture.detectChanges();
      (el().querySelector('.ts-modal__item') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(el().querySelector('.e_Checkout__error')).toBeNull();
    });

    it('the order is sent with the id of the chosen store', () => {
      setup({ stores: () => of(stores) });
      component.checkoutForm.patchValue({ firstName: 'Ann', lastName: 'Lee' });
      chooseButton().click();
      fixture.detectChanges();
      (el().querySelectorAll('.ts-modal__item')[1] as HTMLButtonElement).click();
      component.placeOrder();
      expect(placeOrder).toHaveBeenCalledWith({ firstName: 'Ann', lastName: 'Lee', storeId: 's2', extraPickups: [] });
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
      expect(inputs.length).toBe(4); // first name, last name, 2 extra pickups: the store has no input (H-M2)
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
