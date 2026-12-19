import { readFileSync } from 'fs';
import { resolve } from 'path';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CartService } from '@the-tractor-store/shared-catalog';
import { RemoteEntryComponent } from './entry.component';

// Duplicate checkout (root of the standalone boot). Its error handling is deferred to F3 (TESTING.md).
describe('mfe-checkout RemoteEntryComponent', () => {
  let fixture: ComponentFixture<RemoteEntryComponent>;
  let component: RemoteEntryComponent;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RemoteEntryComponent],
      providers: [provideRouter([]), { provide: CartService, useValue: { clearCart: jest.fn() } }],
    }).compileComponents();
    fixture = TestBed.createComponent(RemoteEntryComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  describe('selector contract (T052)', () => {
    const selector = (RemoteEntryComponent as unknown as { ɵcmp: { selectors: string[][] } }).ɵcmp.selectors[0][0];

    it('is kebab-case app-mfe-checkout-entry', () => {
      expect(selector).toBe('app-mfe-checkout-entry');
    });

    it('matches the tag in src/index.html', () => {
      const html = readFileSync(resolve(__dirname, '../../index.html'), 'utf8');
      expect(html).toContain(`<${selector}>`);
    });
  });

  describe('template a11y (T054)', () => {
    it('every form field has a unique id and a <label for> pointing to it (including extra pickups)', () => {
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
      component.openModal();
      fixture.detectChanges();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      fixture.detectChanges();
      expect(component.isModalOpen()).toBe(false);
    });

    it('clicking the backdrop (a button) closes the overlay', () => {
      component.openModal();
      fixture.detectChanges();
      (el().querySelector('.ts-modal-backdrop') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(component.isModalOpen()).toBe(false);
    });
  });
});
