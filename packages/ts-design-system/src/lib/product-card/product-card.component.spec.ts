import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ComponentRef } from '@angular/core';
import { ProductCardComponent } from './product-card.component';

// The card only shows a product (with its price); adding to the basket lives in decide (guide, Session 1 Phase 9, Tractor
// Store milestone; ts-product-card "with and without price": Session 1 Phase 5), so the card has no add-to-basket API.
describe('ProductCardComponent', () => {
  let component: ProductCardComponent;
  let fixture: ComponentFixture<ProductCardComponent>;
  let componentRef: ComponentRef<ProductCardComponent>;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ProductCardComponent] }).compileComponents();
    fixture = TestBed.createComponent(ProductCardComponent);
    component = fixture.componentInstance;
    componentRef = fixture.componentRef;
    componentRef.setInput('id', '1');
    componentRef.setInput('title', 'Tractor');
    componentRef.setInput('price', 12345);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('renders title, default brand and the formatted price', () => {
    expect(el().querySelector('.ds-card__title')?.textContent).toContain('Tractor');
    expect(el().querySelector('.ds-card__badge')?.textContent).toContain('Tractor Store');
    expect(el().querySelector('.ds-card__price')?.textContent).toContain('$12,345 USD');
  });

  it('renders the given brand, description and image, and falls back to a placeholder on image error', () => {
    componentRef.setInput('brand', 'Acme');
    componentRef.setInput('description', 'Strong');
    componentRef.setInput('image', 'x.png');
    fixture.detectChanges();
    expect(el().querySelector('.ds-card__badge')?.textContent).toContain('Acme');
    expect(el().querySelector('.ds-card__description')?.textContent).toContain('Strong');
    const img = el().querySelector('img') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('x.png');
    img.dispatchEvent(new Event('error'));
    expect(img.src).toContain('placehold.co');
  });

  it('has no add-to-basket API or button', () => {
    expect(el().querySelector('button')).toBeNull();
    const own = Object.getOwnPropertyNames(component);
    expect(own).not.toContain('addToCart');
    expect(own).not.toContain('selectedVariant');
    expect(own).not.toContain('variants');
    expect(Object.getOwnPropertyNames(ProductCardComponent.prototype)).not.toContain('onAddToCartClick');
  });
});
