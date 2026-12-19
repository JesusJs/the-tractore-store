import { TestBed } from '@angular/core/testing';
import { provideApiBaseUrl } from './api-base-url';
import { CART_API_URL, CATALOG_API_URL, INVENTORY_API_URL, ORDER_API_URL } from './tokens';

describe('API url tokens', () => {
  it('derive from API_BASE_URL', () => {
    TestBed.configureTestingModule({ providers: [provideApiBaseUrl('https://api.example.test/')] });
    expect(TestBed.inject(CATALOG_API_URL)).toBe('https://api.example.test/api/v1/catalog');
    expect(TestBed.inject(INVENTORY_API_URL)).toBe('https://api.example.test/api/v1/inventory');
    expect(TestBed.inject(CART_API_URL)).toBe('https://api.example.test/api/v1/cart');
    expect(TestBed.inject(ORDER_API_URL)).toBe('https://api.example.test/api/v1/orders');
  });

  it.each([CATALOG_API_URL, INVENTORY_API_URL, CART_API_URL, ORDER_API_URL])('throw without a provider (%s)', (token) => {
    TestBed.configureTestingModule({});
    expect(() => TestBed.inject(token)).toThrow();
  });
});
