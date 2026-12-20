# Inventario «antes» (T002)

Capturado el 2026-12-20 en la rama `003-carrito-servidor-checkout`, **antes** de tocar código (commit base `6e99ff3`). Para pegar en el PR como «antes».

> Es una foto histórica: no se actualiza. El «después» sale de repetir los mismos `grep` (T048).

## localStorage

```text
packages/shared-catalog/src/lib/cart.service.ts:69:    const saved = localStorage.getItem('tractor_cart');
packages/shared-catalog/src/lib/cart.service.ts:81:    localStorage.setItem('tractor_cart', JSON.stringify(cart));
packages/shared-catalog/src/lib/cart.service.spec.ts:60:    // Reset localStorage
packages/shared-catalog/src/lib/cart.service.spec.ts:61:    localStorage.clear();
packages/shared-catalog/src/lib/cart.service.spec.ts:66:    localStorage.clear();
packages/shared-catalog/src/lib/cart.service.spec.ts:74:    localStorage.setItem('tractor_cart', JSON.stringify(mockCart));
packages/shared-catalog/src/lib/cart.service.spec.ts:95:      localStorage.setItem('tractor_cart', JSON.stringify(mockCart));
packages/shared-catalog/src/lib/cart.service.spec.ts:131:    const local = JSON.parse(localStorage.getItem('tractor_cart') || '{}');
packages/shared-catalog/src/lib/cart.service.spec.ts:136:    localStorage.setItem('tractor_cart', JSON.stringify(mockCart));
packages/shared-catalog/src/lib/cart.service.spec.ts:141:    const local = JSON.parse(localStorage.getItem('tractor_cart') || '{}');
packages/shared-catalog/src/lib/cart.service.spec.ts:147:    localStorage.setItem('tractor_cart', JSON.stringify(mockCart));
packages/shared-catalog/src/lib/cart.service.spec.ts:177:    const local = JSON.parse(localStorage.getItem('tractor_cart') || '{}');
packages/shared-catalog/src/lib/cart.service.spec.ts:206:    localStorage.setItem('tractor_cart', JSON.stringify(mockCart));
packages/shared-catalog/src/lib/cart.service.spec.ts:214:    const local = JSON.parse(localStorage.getItem('tractor_cart') || '{}');
packages/shared-catalog/src/lib/cart.service.spec.ts:229:    localStorage.clear();
packages/shared-catalog/src/lib/cart.service.spec.ts:264:    localStorage.setItem('tractor_cart', JSON.stringify(stored));
packages/shared-catalog/src/lib/cart.service.spec.ts:271:  afterEach(() => localStorage.clear());
packages/shared-catalog/src/lib/cart.service.spec.ts:277:  ])('a %s %s on POST /orders leaves cart() and localStorage unchanged', (status, code) => {
packages/shared-catalog/src/lib/cart.service.spec.ts:279:    const localBefore = localStorage.getItem('tractor_cart');
packages/shared-catalog/src/lib/cart.service.spec.ts:289:    expect(localStorage.getItem('tractor_cart')).toBe(localBefore);
```

## cart fns

```text
packages/mfe-checkout/src/app/remote-entry/entry.component.ts:26:export class RemoteEntryComponent implements OnInit {
packages/mfe-checkout/src/app/remote-entry/entry.component.ts:107:      this.cartService.clearCart();
packages/mfe-checkout/src/app/remote-entry/entry.component.spec.ts:6:import { RemoteEntryComponent } from './entry.component';
packages/mfe-checkout/src/app/remote-entry/entry.component.spec.ts:9:describe('mfe-checkout RemoteEntryComponent', () => {
packages/mfe-checkout/src/app/remote-entry/entry.component.spec.ts:10:  let fixture: ComponentFixture<RemoteEntryComponent>;
packages/mfe-checkout/src/app/remote-entry/entry.component.spec.ts:11:  let component: RemoteEntryComponent;
packages/mfe-checkout/src/app/remote-entry/entry.component.spec.ts:16:      imports: [RemoteEntryComponent],
packages/mfe-checkout/src/app/remote-entry/entry.component.spec.ts:17:      providers: [provideRouter([]), { provide: CartService, useValue: { clearCart: jest.fn() } }],
packages/mfe-checkout/src/app/remote-entry/entry.component.spec.ts:19:    fixture = TestBed.createComponent(RemoteEntryComponent);
packages/mfe-checkout/src/app/remote-entry/entry.component.spec.ts:25:    const selector = (RemoteEntryComponent as unknown as { ɵcmp: { selectors: string[][] } }).ɵcmp.selectors[0][0];
packages/mfe-explore/src/app/remote-entry/entry.component.ts:16:export class RemoteEntryComponent {
packages/mfe-decide/src/app/remote-entry/entry.component.ts:33:export class RemoteEntryComponent implements OnInit, OnDestroy {
packages/mfe-checkout/src/bootstrap.ts:3:import { RemoteEntryComponent } from './app/remote-entry/entry.component';
packages/mfe-checkout/src/bootstrap.ts:5:bootstrapApplication(RemoteEntryComponent, appConfig).catch((err) =>
apps/shell/src/components/header/header.component.ts:31:  public toggleCart(): void {
packages/mfe-decide/src/app/remote-entry/entry.component.spec.ts:7:import { RemoteEntryComponent } from './entry.component';
packages/mfe-decide/src/app/remote-entry/entry.component.spec.ts:17:describe('mfe-decide RemoteEntryComponent', () => {
packages/mfe-decide/src/app/remote-entry/entry.component.spec.ts:18:  let fixture: ComponentFixture<RemoteEntryComponent>;
packages/mfe-decide/src/app/remote-entry/entry.component.spec.ts:31:      imports: [RemoteEntryComponent],
packages/mfe-decide/src/app/remote-entry/entry.component.spec.ts:39:    fixture = TestBed.createComponent(RemoteEntryComponent);
packages/mfe-decide/src/app/remote-entry/entry.component.spec.ts:130:    const selector = (RemoteEntryComponent as unknown as { ɵcmp: { selectors: string[][] } }).ɵcmp.selectors[0][0];
packages/mfe-decide/src/app/remote-entry/entry.routes.ts:2:import { RemoteEntryComponent } from './entry.component';
packages/mfe-decide/src/app/remote-entry/entry.routes.ts:8:    component: RemoteEntryComponent,
packages/mfe-decide/src/app/remote-entry/entry.routes.ts:14:    component: RemoteEntryComponent,
packages/mfe-explore/src/bootstrap.ts:3:import { RemoteEntryComponent } from './app/remote-entry/entry.component';
packages/mfe-explore/src/bootstrap.ts:5:bootstrapApplication(RemoteEntryComponent, appConfig).catch((err) =>
packages/mfe-decide/src/bootstrap.ts:3:import { RemoteEntryComponent } from './app/remote-entry/entry.component';
packages/mfe-decide/src/bootstrap.ts:5:bootstrapApplication(RemoteEntryComponent, appConfig).catch((err) =>
packages/mfe-explore/src/app/remote-entry/entry.component.spec.ts:3:import { RemoteEntryComponent } from './entry.component';
packages/mfe-explore/src/app/remote-entry/entry.component.spec.ts:6:describe('mfe-explore RemoteEntryComponent selector', () => {
packages/mfe-explore/src/app/remote-entry/entry.component.spec.ts:7:  const selector = (RemoteEntryComponent as unknown as { ɵcmp: { selectors: string[][] } }).ɵcmp.selectors[0][0];
packages/shared-catalog/src/lib/cart.service.spec.ts:212:    service.clearCart();
packages/shared-catalog/src/lib/cart.service.ts:29:  private hydrateCart(cart: Cart): Observable<Cart> {
packages/shared-catalog/src/lib/cart.service.ts:68:  private getLocalCart(): Cart {
packages/shared-catalog/src/lib/cart.service.ts:80:  private saveLocalCart(cart: Cart) {
packages/shared-catalog/src/lib/cart.service.ts:91:        this.hydrateCart(this.getLocalCart()).pipe(
packages/shared-catalog/src/lib/cart.service.ts:102:    const cart = this.getLocalCart();
packages/shared-catalog/src/lib/cart.service.ts:117:    this.saveLocalCart(cart);
packages/shared-catalog/src/lib/cart.service.ts:120:      switchMap(c => this.hydrateCart(c)),
packages/shared-catalog/src/lib/cart.service.ts:127:    const cart = this.getLocalCart();
packages/shared-catalog/src/lib/cart.service.ts:129:    this.saveLocalCart(cart);
packages/shared-catalog/src/lib/cart.service.ts:132:      switchMap(c => this.hydrateCart(c)),
packages/shared-catalog/src/lib/cart.service.ts:168:        this.saveLocalCart(empty);
packages/shared-catalog/src/lib/cart.service.ts:180:  clearCart(): void {
packages/shared-catalog/src/lib/cart.service.ts:182:    this.saveLocalCart(empty);
```

## loadCart

```text
packages/mfe-checkout/src/page/checkout/checkout.component.ts:48:    this.cartService.loadCart().subscribe({
packages/mfe-checkout/src/page/checkout/checkout.component.spec.ts:17:  function setup(opts: { placeOrder?: () => Observable<unknown>; loadCart?: () => Observable<unknown>; stores?: () => Observable<unknown> } = {}) {
packages/mfe-checkout/src/page/checkout/checkout.component.spec.ts:23:        { provide: CartService, useValue: { loadCart: opts.loadCart ?? (() => of({})), placeOrder } },
packages/mfe-checkout/src/page/checkout/checkout.component.spec.ts:87:    setup({ loadCart: () => throwError(() => err(0, 'UNKNOWN', '')) });
packages/mfe-checkout/src/page/checkout/checkout.component.spec.ts:93:      loadCart: () => throwError(() => err(500, 'UNKNOWN', 'trace-cart')),
packages/mfe-explore/src/page/machines/machines.component.spec.ts:55:        { provide: CartService, useValue: { loadCart: () => of({}), addToCart } },
packages/mfe-explore/src/page/machines/machines.component.ts:47:    this.cartService.loadCart().subscribe({
packages/shared-catalog/src/lib/cart.service.ts:85:  loadCart(): Observable<Cart> {
packages/shared-catalog/src/lib/cart.service.spec.ts:75:    service.loadCart().subscribe(cart => {
packages/shared-catalog/src/lib/cart.service.spec.ts:87:  describe('loadCart when GET /cart fails (FR-005)', () => {
packages/shared-catalog/src/lib/cart.service.spec.ts:98:      service.loadCart().subscribe({ next: () => (next = true), error: (e) => (error = e) });
packages/shared-catalog/src/lib/cart.service.spec.ts:111:      service.loadCart().subscribe({ error: (e) => (error = e) });
packages/shared-catalog/src/lib/cart.service.spec.ts:118:      service.loadCart().subscribe({ error: (e) => (error = e) });
packages/shared-catalog/src/lib/cart.service.spec.ts:148:    service.loadCart().subscribe();
packages/shared-catalog/src/lib/cart.service.spec.ts:207:    service.loadCart().subscribe();
packages/shared-catalog/src/lib/cart.service.spec.ts:233:    service.loadCart().subscribe();
packages/shared-catalog/src/lib/cart.service.spec.ts:267:    service.loadCart().subscribe();
packages/mfe-checkout/src/page/cart/cart.component.spec.ts:17:  function setup(loadCart: () => Observable<unknown>, removeFromCart?: () => Observable<unknown>) {
packages/mfe-checkout/src/page/cart/cart.component.spec.ts:22:        { provide: CartService, useValue: { cart: signal(cartWithItem), loadCart, removeFromCart: removeFromCart ?? (() => of(cartWithItem)) } },
packages/mfe-checkout/src/page/cart/cart.component.spec.ts:32:  ])('loadCart failing with %s shows a generic alert and keeps the local lines visible', (status, text) => {
packages/mfe-checkout/src/page/cart/cart.component.ts:23:    this.cartService.loadCart().subscribe({
```
