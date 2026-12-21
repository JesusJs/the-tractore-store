import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, EMPTY, defer, from, of, throwError } from 'rxjs';
import { catchError, concatMap, finalize, map, shareReplay, switchMap, tap, toArray } from 'rxjs/operators';
import { CART_API_URL, ORDER_API_URL } from './tokens';
import { Cart, OrderPayload, OrderReceipt, OrderRequestBody } from '../models/catalog.models';
import { toApiError } from './api-error';

/** Options applied to every cross-origin request so the browser
 *  forwards the `ts_session` HttpOnly cookie automatically. */
const CREDS = { withCredentials: true };

/** Key used by earlier versions to keep the basket in the browser. Only ever removed now. */
const LEGACY_STORAGE_KEY = 'tractor_cart';

const EMPTY_CART: Cart = { items: [], totalItems: 0, subTotal: 0, tax: 0, total: 0 };

/**
 * Reactive cache of the server basket (ADR 0005). The server is the source of
 * truth: every response replaces the signal as is, nothing is recalculated and
 * nothing is persisted in the browser.
 */
@Injectable({
  providedIn: 'root',
})
export class CartService {
  private http = inject(HttpClient);
  private cartUrl = inject(CART_API_URL);
  private orderUrl = inject(ORDER_API_URL);

  private _cart = signal<Cart>(EMPTY_CART);
  private _loaded = signal(false);

  /** Last cart accepted from the server (empty until the first response). */
  public readonly cart = this._cart.asReadonly();
  public readonly cartCount = computed(() => this._cart().totalItems);
  /** `true` after a successful `GET /cart`. */
  public readonly loaded = this._loaded.asReadonly();

  /** The single `GET /cart` in flight, shared by `loadCart()` and `ensureLoaded()` (H10). */
  private loading$: Observable<Cart> | null = null;
  /** Mutations in flight, one per operation and SKU (research §2). */
  private inFlight = new Map<string, Observable<Cart>>();
  /** Request counter shared by loads and mutations: only a newer response is applied (H3). */
  private seq = 0;
  private lastApplied = 0;

  constructor() {
    // Orphan data from previous versions: remove it without reading it (H11).
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // Storage unavailable (private mode, denied): nothing to clean.
    }
  }

  /** `GET /cart`. A call made while another is in flight shares that request. */
  loadCart(): Observable<Cart> {
    if (!this.loading$) {
      this.loading$ = defer(() => {
        const seq = ++this.seq;
        return this.http.get<Cart>(this.cartUrl, CREDS).pipe(
          tap((cart) => {
            this.apply(cart, seq);
            this._loaded.set(true);
          })
        );
      }).pipe(
        catchError((err) => throwError(() => toApiError(err))),
        finalize(() => (this.loading$ = null)),
        shareReplay({ bufferSize: 1, refCount: false })
      );
    }
    return this.loading$;
  }

  /** Emits the cached cart if it was already loaded; otherwise loads it (sharing the in-flight request). */
  ensureLoaded(): Observable<Cart> {
    return defer(() => (this._loaded() ? of(this._cart()) : this.loadCart()));
  }

  /** Add one unit of a variant SKU (`POST /cart/items`). */
  addToCart(sku: string): Observable<Cart> {
    return this.mutate(`add:${sku}`, () =>
      this.http.post<Cart>(`${this.cartUrl}/items`, { sku }, CREDS)
    );
  }

  /** Remove a variant SKU (`DELETE /cart/items/{sku}`); an absent SKU is a 200 without changes. */
  removeFromCart(sku: string): Observable<Cart> {
    return this.mutate(`remove:${sku}`, () =>
      this.http.delete<Cart>(`${this.cartUrl}/items/${encodeURIComponent(sku)}`, CREDS)
    );
  }

  /**
   * Place the order with the lines of the server cart (sent as received; the
   * backend only uses `variantId` and `quantity`). The backend does not empty
   * the basket on `POST /orders`, so after the 201 the lines are removed one by
   * one; a failing `DELETE` never hides the receipt (non-atomic, see ADR 0005).
   */
  placeOrder(payload: Omit<OrderPayload, 'items'>): Observable<OrderReceipt> {
    return defer(() => {
      const lines = this._cart().items;
      const { extraPickups, ...rest } = payload;
      const body: OrderRequestBody = {
        ...rest,
        ...(extraPickups && extraPickups.length > 0 ? { extraPickups: extraPickups.join(', ') } : {}),
        items: lines.map((item) => ({
          productId: item.productId,
          variantId: item.variantId,
          productName: item.productName,
          variantName: item.variantName,
          price: item.price,
          quantity: item.quantity,
          image: item.image,
        })),
      };
      const skus = lines.map((item) => item.variantId);

      return this.http.post<OrderReceipt>(this.orderUrl, body, CREDS).pipe(
        catchError((err) => {
          const apiError = toApiError(err);
          if (apiError.status === 409 && apiError.code === 'CART_EMPTY') {
            // Stale view: resync, ignoring the outcome, and still report the error.
            this.loadCart().subscribe({ error: () => undefined });
          }
          return throwError(() => apiError);
        }),
        switchMap((receipt) => this.clearServerCart(skus).pipe(map(() => receipt)))
      );
    });
  }

  /** Get a saved order by ID */
  getOrder(id: string): Observable<OrderReceipt> {
    return this.http.get<OrderReceipt>(`${this.orderUrl}/${id}`, CREDS);
  }

  /** Sequential and tolerant: one failing `DELETE` does not stop the others. */
  private clearServerCart(skus: string[]): Observable<unknown> {
    return from(skus).pipe(
      concatMap((sku) => this.removeFromCart(sku).pipe(catchError(() => EMPTY))),
      toArray()
    );
  }

  /** Runs a mutation once per key while it is in flight; late joiners get the same response. */
  private mutate(key: string, request: () => Observable<Cart>): Observable<Cart> {
    const pending = this.inFlight.get(key);
    if (pending) return pending;

    // Free the key before complete/error reach the subscribers: a chained call
    // (`concatMap`) subscribes right on complete and must start a new request,
    // not replay this finished one. `finalize` stays for unsubscribe.
    const release = () => {
      if (this.inFlight.get(key) === shared$) this.inFlight.delete(key);
    };
    const shared$: Observable<Cart> = defer(() => {
      const seq = ++this.seq;
      return request().pipe(tap((cart) => this.apply(cart, seq)));
    }).pipe(
      tap({ complete: release, error: release }),
      catchError((err) => throwError(() => toApiError(err))),
      finalize(release),
      shareReplay({ bufferSize: 1, refCount: false })
    );
    this.inFlight.set(key, shared$);
    return shared$;
  }

  private apply(cart: Cart, seq: number): void {
    if (seq > this.lastApplied) {
      this.lastApplied = seq;
      this._cart.set(cart);
    }
  }
}
