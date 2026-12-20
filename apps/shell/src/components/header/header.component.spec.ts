import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { ApiError, CartService } from '@the-tractor-store/shared-catalog';
import { HeaderComponent } from './header.component';

describe('HeaderComponent', () => {
  let fixture: ComponentFixture<HeaderComponent>;
  let component: HeaderComponent;
  let loadCart: jest.Mock;
  const count = signal(0);

  function setup(load: () => Observable<unknown> = () => of({})) {
    loadCart = jest.fn(load);
    TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [provideRouter([]), { provide: CartService, useValue: { loadCart, cartCount: count } }],
    });
    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(() => count.set(0));
  afterEach(() => jest.restoreAllMocks());

  it('should create', () => {
    setup();
    expect(component).toBeTruthy();
  });

  it('loads the cart once on init', () => {
    setup();
    expect(loadCart).toHaveBeenCalledTimes(1);
  });

  it('a failing load is silent: no throw, no alert, no console output (C1)', () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    expect(() => setup(() => throwError(() => new ApiError({ status: 500, code: 'INTERNAL', message: 'x' })))).not.toThrow();
    expect((fixture.nativeElement as HTMLElement).querySelector('ds-alert, [role="alert"]')).toBeNull();
    expect(error).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
  });

  it('the badge shows cartCount()', () => {
    setup();
    const badge = () => (fixture.nativeElement as HTMLElement).querySelector('.ts-header__cart-badge');
    expect(badge()).toBeNull();
    count.set(3);
    fixture.detectChanges();
    expect(badge()?.textContent?.trim()).toBe('3');
  });

  it('H5: dead toggleCart (and its console.log) is gone', () => {
    setup();
    expect(Object.getOwnPropertyNames(HeaderComponent.prototype)).not.toContain('toggleCart');
    expect((fixture.nativeElement as HTMLElement).innerHTML).not.toContain('toggleCart');
  });
});
