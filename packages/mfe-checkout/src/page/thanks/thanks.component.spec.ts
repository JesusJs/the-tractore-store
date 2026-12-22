import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { ApiError, CartService } from '@the-tractor-store/shared-catalog';
import { ThanksPageComponent } from './thanks.component';

describe('ThanksPageComponent errors (review 002 #3)', () => {
  let fixture: ComponentFixture<ThanksPageComponent>;
  const el = () => fixture.nativeElement as HTMLElement;

  function setup(getOrder: () => Observable<unknown>, orderId: string | null = 'o-1') {
    TestBed.configureTestingModule({
      imports: [ThanksPageComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParams: orderId ? { orderId } : {} } } },
        { provide: CartService, useValue: { getOrder } },
      ],
    });
    fixture = TestBed.createComponent(ThanksPageComponent);
    fixture.detectChanges();
  }

  it.each([
    [404, 'ORDER_NOT_FOUND', 'We could not find what you asked for.'],
    [500, 'INTERNAL', 'Something went wrong on our side. Please try again later.'],
  ])('getOrder failing with %s shows the alert with the traceId', (status, code, text) => {
    setup(() => throwError(() => new ApiError({ status, code, message: 'x', traceId: 't-order' })));
    const alert = el().querySelector('ds-alert');
    expect(alert?.textContent).toContain(text);
    expect(alert?.textContent).toContain('t-order');
    expect(el().textContent).not.toContain('Could not load order details.');
  });

  it('shows no alert without an orderId', () => {
    setup(() => of({}), null);
    expect(el().querySelector('ds-alert')).toBeNull();
  });
});
