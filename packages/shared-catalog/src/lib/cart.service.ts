import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, EMPTY, ReplaySubject, Subject, defer, from, of, throwError, timer } from 'rxjs';
import { catchError, concatMap, finalize, map, shareReplay, switchMap, takeUntil, tap, timeout, toArray } from 'rxjs/operators';
import { CART_API_URL, ORDER_API_URL } from './tokens';
import { Cart, OrderPayload, OrderReceipt, OrderRequestBody } from '../models/catalog.models';
import { toApiError } from './api-error';

/** Options applied to every cross-origin request so the browser
 *  forwards the `ts_session` HttpOnly cookie automatically. */
const CREDS = { withCredentials: true };

/** Key used by earlier versions to keep the basket in the browser. Only ever removed now. */
const LEGACY_STORAGE_KEY = 'tractor_cart';

/** A cart request without an answer fails after this time, so it cannot hold the queue forever. */
const CART_TIMEOUT_MS = 10_000;
/** The receipt of an order that already exists does not wait longer than this for the basket to be emptied. */
const CLEAR_TIMEOUT_MS = 5_000;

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
  /** Cart operations waiting for their turn (H3). */
  private readonly queue = new Subject<Observable<Cart>>();

  constructor() {
    this.queue.pipe(concatMap((operation) => operation.pipe(catchError(() => EMPTY)))).subscribe();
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
      this.loading$ = this.enqueue(this.http.get<Cart>(this.cartUrl, CREDS)).pipe(
        tap(() => this._loaded.set(true)),
        catchError((err) => throwError(() => toApiError(err))),
        finalize(() => (this.loading$ = null)),
        shareReplay({ bufferSize: 1, refCount: false })
      );
    }
    return this.loading$;
  }

  /**
   * Emits the cached cart if it was already loaded, once the operations in the queue are done;
   * otherwise loads it (sharing the in-flight request).
   */
  ensureLoaded(): Observable<Cart> {
    return defer(() => (this._loaded() ? this.enqueue(defer(() => of(this._cart()))) : this.loadCart()));
  }

  /** Add one unit of a variant SKU (`POST /cart/items`). */
  addToCart(sku: string): Observable<Cart> {
    return this.mutate(`add:${sku}`, () =>
      this.http.post<Cart>(`${this.cartUrl}/items`, { sku }, CREDS)
    );
  }

  /** Remove a variant SKU (`DELETE /cart/items/{sku}`); an absent SKU is a 200 without changes. */
  removeFromCart(sku: string): Observable<Cart> {
    return this.mutate(`remove:${sku}`, () => this.deleteLine(sku));
  }

  /**
   * Place the order with the lines of the server cart; if it was not loaded (the guard lets
   * the user in after a failed load), it is loaded first. Only `variantId` and
   * `quantity` are sent: the backend ignores the rest and takes price and
   * names from its catalog (api-contract, ADR 0011). The backend does not empty
   * the basket on `POST /orders`, so after the 201 the lines are removed one by
   * one; a failing or unanswered `DELETE` never hides the receipt (non-atomic, see ADR 0005).
   */
  placeOrder(payload: Omit<OrderPayload, 'items'>): Observable<OrderReceipt> {
    return this.ensureLoaded().pipe(switchMap(({ items: lines }) => {
      const { extraPickups, ...rest } = payload;
      const body: OrderRequestBody = {
        ...rest,
        ...(extraPickups && extraPickups.length > 0 ? { extraPickups: extraPickups.join(', ') } : {}),
        items: lines.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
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
    }));
  }

  /** Get a saved order by ID */
  getOrder(id: string): Observable<OrderReceipt> {
    return this.http.get<OrderReceipt>(`${this.orderUrl}/${encodeURIComponent(id)}`, CREDS);
  }

  private deleteLine(sku: string): Observable<Cart> {
    return this.http.delete<Cart>(`${this.cartUrl}/items/${encodeURIComponent(sku)}`, CREDS);
  }

  /**
   * Sequential and tolerant: one failing `DELETE` does not stop the others, and the one still
   * unanswered after `CLEAR_TIMEOUT_MS` is cancelled.
   */
  private clearServerCart(skus: string[]): Observable<unknown> {
    return this.enqueue(
      from(skus).pipe(
        concatMap((sku) => this.deleteLine(sku).pipe(catchError(() => EMPTY))),
        takeUntil(timer(CLEAR_TIMEOUT_MS))
      )
    ).pipe(toArray());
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
    const shared$: Observable<Cart> = this.enqueue(defer(request)).pipe(
      tap({ complete: release, error: release }),
      catchError((err) => throwError(() => toApiError(err))),
      finalize(release),
      shareReplay({ bufferSize: 1, refCount: false })
    );
    this.inFlight.set(key, shared$);
    return shared$;
  }

  /**
   * Runs the cart operations one at a time, so the responses arrive in the order the
   * server applied them and the last one is always the current cart.
   */
  private enqueue(operation: Observable<Cart>): Observable<Cart> {
    return defer(() => {
      const result = new ReplaySubject<Cart>(1);
      this.queue.next(
        operation.pipe(
          timeout(CART_TIMEOUT_MS),
          tap({
            next: (cart) => {
              this._cart.set(cart);
              result.next(cart);
            },
            error: (err) => result.error(err),
            complete: () => result.complete(),
          })
        )
      );
      return result;
    });
  }
}
