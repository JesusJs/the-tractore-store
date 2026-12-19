import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CheckoutStoreComponent } from './checkout-store.component';

describe('CheckoutStoreComponent', () => {
  let component: CheckoutStoreComponent;
  let fixture: ComponentFixture<CheckoutStoreComponent>;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CheckoutStoreComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(CheckoutStoreComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('stores', [{ id: 's1', name: 'Store 1', address: 'a', city: 'c' }]);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('names its outputs storeSelected and dismissed (no native event names)', () => {
    expect(component.storeSelected).toBeDefined();
    expect(component.dismissed).toBeDefined();
    expect((component as unknown as Record<string, unknown>)['select']).toBeUndefined();
    expect((component as unknown as Record<string, unknown>)['close']).toBeUndefined();
  });

  it('emits storeSelected with the id when a store is chosen', () => {
    const spy = jest.fn();
    component.storeSelected.subscribe(spy);
    (el().querySelector('.e_StorePicker_dialog__select') as HTMLButtonElement).click();
    expect(spy).toHaveBeenCalledWith('s1');
  });

  it('emits dismissed when closing', () => {
    const spy = jest.fn();
    component.dismissed.subscribe(spy);
    (el().querySelector('.e_StorePicker_dialog__close') as HTMLButtonElement).click();
    expect(spy).toHaveBeenCalled();
  });

  it('uses native <button type="button"> for every action', () => {
    const buttons = Array.from(el().querySelectorAll('button'));
    expect(buttons.length).toBeGreaterThanOrEqual(2);
    for (const b of buttons) expect(b.getAttribute('type')).toBe('button');
  });
});
