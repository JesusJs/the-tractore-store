import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { CartService } from './cart.service';
import { CART_API_URL, ORDER_API_URL } from './tokens';
import { Cart, OrderReceipt, Product } from '../models/catalog.models';
import { CatalogService } from './catalog.service';
import { of } from 'rxjs';
import { ApiError } from './api-error';
import { provideTestApiBaseUrl } from './testing/provide-test-api-base-url';

describe('CartService', () => {
  let service: CartService;
  let httpMock: HttpTestingController;
  const mockCartUrl = '/api/cart';
  const mockOrderUrl = '/api/order';

  const mockProduct: Product = {
    id: 'p1', name: 'Tractor 1', description: '', category: 'all', slug: 'tractor-1', mainImage: '', tags: [], basePrice: 100, isActive: true, createdAt: new Date(),
    variants: [{ id: 'v1', name: 'V1', price: 100, sku: 'v1', stock: 10, attributes: {}, images: [] }, { id: 'v2', name: 'V2', price: 150, sku: 'v2', stock: 10, attributes: {}, images: [] }]
  };

  const mockCart: Cart = {
    items: [
      { productId: 'p1', variantId: 'v1', productName: 'Tractor 1', variantName: 'v1', price: 100, quantity: 1, image: '' }
    ],
    totalItems: 1,
    subTotal: 100,
    tax: 21,
    total: 121
  };

  let mockCatalogService: Partial<CatalogService>;

  beforeEach(() => {
    mockCatalogService = {
      getCategory: jest.fn().mockReturnValue(of({ products: [{ id: 'p1', name: 'Tractor 1', price: 100, variants: ['v1', 'v2'], image: '' }] }))
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CART_API_URL, useValue: mockCartUrl },
        { provide: ORDER_API_URL, useValue: mockOrderUrl },
        { provide: CatalogService, useValue: mockCatalogService }
      ]
    });
    service = TestBed.inject(CartService);
    httpMock = TestBed.inject(HttpTestingController);

    // Regression guard (C4): every request must carry the session cookie.
    const expectOne = httpMock.expectOne.bind(httpMock);
    httpMock.expectOne = ((...args: Parameters<typeof expectOne>) => {
      const req = expectOne(...args);
      expect(req.request.withCredentials).toBe(true);
      return req;
    }) as typeof httpMock.expectOne;

    // Reset localStorage
    localStorage.clear();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should load cart and update signal', () => {
    localStorage.setItem('tractor_cart', JSON.stringify(mockCart));
    service.loadCart().subscribe(cart => {
      expect(cart).toEqual(mockCart);
    });

    const req = httpMock.expectOne(mockCartUrl);
    expect(req.request.method).toBe('GET');
    req.flush(null);

    expect(service.cart()).toEqual(mockCart);
    expect(service.cartCount()).toBe(1);
  });

  describe('loadCart when GET /cart fails (FR-005)', () => {
    const failures: [string, (r: ReturnType<HttpTestingController['expectOne']>) => void, number][] = [
      ['500 JSON', (r) => r.flush({ code: 'INTERNAL', message: 'm', traceId: 't-1' }, { status: 500, statusText: 'x' }), 500],
      ['network down', (r) => r.error(new ProgressEvent('error')), 0],
      ['502 non-JSON body', (r) => r.flush('<html>bad</html>', { status: 502, statusText: 'Bad Gateway' }), 502],
    ];

    it.each(failures)('%s: keeps the local cart and then errors with ApiError', (_n, fail, status) => {
      localStorage.setItem('tractor_cart', JSON.stringify(mockCart));
      let error: unknown;
      let next = false;
      service.loadCart().subscribe({ next: () => (next = true), error: (e) => (error = e) });

      fail(httpMock.expectOne(mockCartUrl));

      expect(next).toBe(false);
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(status);
      expect(service.cart()).toEqual(mockCart);
      expect(service.cartCount()).toBe(1);
    });

    it('exposes code and traceId of a JSON error', () => {
      let error: unknown;
      service.loadCart().subscribe({ error: (e) => (error = e) });
      httpMock.expectOne(mockCartUrl).flush({ code: 'INTERNAL', message: 'm', traceId: 't-1' }, { status: 500, statusText: 'x' });
      expect(error).toMatchObject({ code: 'INTERNAL', traceId: 't-1' });
    });

    it('does not error when GET /cart succeeds', () => {
      let error: unknown;
      service.loadCart().subscribe({ error: (e) => (error = e) });
      httpMock.expectOne(mockCartUrl).flush('');
      expect(error).toBeUndefined();
    });
  });

  it('should add to cart', () => {
    service.addToCart('v2').subscribe(cart => {
      expect(cart.items.length).toBe(1);
      expect(cart.items[0].variantId).toBe('v2');
      expect(cart.items[0].quantity).toBe(1);
    });
    
    const local = JSON.parse(localStorage.getItem('tractor_cart') || '{}');
    expect(local.items[0].variantId).toBe('v2');
  });

  it('should remove from cart', () => {
    localStorage.setItem('tractor_cart', JSON.stringify(mockCart));
    service.removeFromCart('v1').subscribe(cart => {
      expect(cart.items.length).toBe(0);
    });

    const local = JSON.parse(localStorage.getItem('tractor_cart') || '{}');
    expect(local.items.length).toBe(0);
  });

  it('should place order and clear cart', () => {
    // First load cart so it has items
    localStorage.setItem('tractor_cart', JSON.stringify(mockCart));
    service.loadCart().subscribe();
    
    const reqCart = httpMock.expectOne(mockCartUrl);
    reqCart.flush(null);

    const mockReceipt: OrderReceipt = {
      id: 'ord1',
      firstName: 'John',
      lastName: 'Doe',
      storeId: 'store1',
      extraPickups: [],
      items: [],
      subTotal: 100,
      tax: 10,
      total: 110,
      placedAt: new Date().toISOString(),
      status: 'Placed'
    };

    service.placeOrder({ firstName: 'John', lastName: 'Doe', storeId: 'store1' }).subscribe(receipt => {
      expect(receipt).toEqual(mockReceipt);
    });

    const req = httpMock.expectOne(mockOrderUrl);
    expect(req.request.method).toBe('POST');
    // Note: placeOrder still uses real API logic
    req.flush(mockReceipt);

    expect(service.cartCount()).toBe(0); // Cart should be cleared
    const local = JSON.parse(localStorage.getItem('tractor_cart') || '{}');
    expect(local.items.length).toBe(0);
  });

  it('should get order', () => {
    const mockReceipt: OrderReceipt = {
      id: 'ord1',
      firstName: 'John',
      lastName: 'Doe',
      storeId: 'store1',
      extraPickups: [],
      items: [],
      subTotal: 100,
      tax: 10,
      total: 110,
      placedAt: new Date().toISOString(),
      status: 'Placed'
    };

    service.getOrder('ord1').subscribe(receipt => {
      expect(receipt).toEqual(mockReceipt);
    });

    const req = httpMock.expectOne(`${mockOrderUrl}/ord1`);
    expect(req.request.method).toBe('GET');
    req.flush(mockReceipt);
  });

  it('should clear cart manually', () => {
    localStorage.setItem('tractor_cart', JSON.stringify(mockCart));
    service.loadCart().subscribe();
    
    const reqCart = httpMock.expectOne(mockCartUrl);
    reqCart.flush(null);

    service.clearCart();
    expect(service.cartCount()).toBe(0);
    const local = JSON.parse(localStorage.getItem('tractor_cart') || '{}');
    expect(local.items.length).toBe(0);
  });
});

describe('CartService URLs from API_BASE_URL', () => {
  it('uses <base>/api/v1/cart and /orders with credentials', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTestApiBaseUrl(),
        { provide: CatalogService, useValue: { getCategory: () => of({ products: [] }) } },
      ],
    });
    localStorage.clear();
    const service = TestBed.inject(CartService);
    const http = TestBed.inject(HttpTestingController);

    service.loadCart().subscribe();
    const cartReq = http.expectOne('http://api.test/api/v1/cart');
    expect(cartReq.request.withCredentials).toBe(true);
    cartReq.flush('');

    service.placeOrder({ firstName: 'A', lastName: 'B', storeId: 's' }).subscribe();
    const orderReq = http.expectOne('http://api.test/api/v1/orders');
    expect(orderReq.request.method).toBe('POST');
    expect(orderReq.request.withCredentials).toBe(true);
    orderReq.flush({});
    http.verify();
  });
});

describe('CartService.placeOrder failures keep the cart (review 002 #4, FR-006)', () => {
  const stored = {
    items: [{ productId: 'p1', variantId: 'v1', productName: 'Tractor 1', variantName: 'v1', price: 100, quantity: 2, image: '' }],
    totalItems: 2, subTotal: 200, tax: 42, total: 242,
  };
  let service: CartService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTestApiBaseUrl(),
        { provide: CatalogService, useValue: { getCategory: () => of({ products: [{ id: 'p1', name: 'Tractor 1', price: 100, variants: ['v1'], image: '' }] }) } },
      ],
    });
    localStorage.setItem('tractor_cart', JSON.stringify(stored));
    service = TestBed.inject(CartService);
    http = TestBed.inject(HttpTestingController);
    service.loadCart().subscribe();
    http.expectOne('http://api.test/api/v1/cart').flush('');
  });

  afterEach(() => localStorage.clear());

  it.each([
    [404, 'VARIANT_NOT_FOUND'],
    [409, 'OUT_OF_STOCK'],
    [500, 'INTERNAL'],
  ])('a %s %s on POST /orders leaves cart() and localStorage unchanged', (status, code) => {
    const before = JSON.stringify(service.cart());
    const localBefore = localStorage.getItem('tractor_cart');
    expect(service.cartCount()).toBe(2);

    let failure: unknown;
    service.placeOrder({ firstName: 'A', lastName: 'B', storeId: 's' }).subscribe({ error: (e) => (failure = e) });
    http.expectOne('http://api.test/api/v1/orders').flush({ code, message: 'm', traceId: 't-o' }, { status, statusText: 'x' });

    expect(failure).toBeDefined();
    expect(service.cartCount()).toBe(2);
    expect(JSON.stringify(service.cart())).toBe(before);
    expect(localStorage.getItem('tractor_cart')).toBe(localBefore);
    http.verify();
  });
});
