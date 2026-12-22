import { TestBed } from '@angular/core/testing';
import { CART_API_URL, CATALOG_API_URL, INVENTORY_API_URL, ORDER_API_URL } from '../tokens';
import { provideTestApiBaseUrl } from './provide-test-api-base-url';

describe('provideTestApiBaseUrl', () => {
  it('resolves the 4 tokens against http://api.test by default', () => {
    TestBed.configureTestingModule({ providers: [provideTestApiBaseUrl()] });
    expect(TestBed.inject(CATALOG_API_URL)).toBe('http://api.test/api/v1/catalog');
    expect(TestBed.inject(INVENTORY_API_URL)).toBe('http://api.test/api/v1/inventory');
    expect(TestBed.inject(CART_API_URL)).toBe('http://api.test/api/v1/cart');
    expect(TestBed.inject(ORDER_API_URL)).toBe('http://api.test/api/v1/orders');
  });

  it('accepts a custom URL', () => {
    TestBed.configureTestingModule({ providers: [provideTestApiBaseUrl('http://other.test')] });
    expect(TestBed.inject(CART_API_URL)).toBe('http://other.test/api/v1/cart');
  });
});
