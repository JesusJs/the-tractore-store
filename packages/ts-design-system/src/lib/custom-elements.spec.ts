import { Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { registerCustomElements } from './custom-elements';

describe('registerCustomElements', () => {
  const tags = ['ds-button-ce', 'ds-product-card-ce', 'ds-variant-option-ce', 'ds-mini-cart-ce'];

  it('defines the four custom elements and can be called again without redefining them', () => {
    const injector = TestBed.inject(Injector);
    registerCustomElements(injector);
    for (const tag of tags) expect(customElements.get(tag)).toBeDefined();

    const before = tags.map((t) => customElements.get(t));
    expect(() => registerCustomElements(injector)).not.toThrow();
    expect(tags.map((t) => customElements.get(t))).toEqual(before);
  });
});
