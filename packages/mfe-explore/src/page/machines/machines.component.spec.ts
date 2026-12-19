import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MachinesComponent } from './machines.component';
import { provideTestApiBaseUrl } from '@the-tractor-store/shared-catalog';

describe('MachinesComponent', () => {
  let component: MachinesComponent;
  let fixture: ComponentFixture<MachinesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MachinesComponent],
      providers: [
        provideTestApiBaseUrl(),
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting()
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MachinesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows an alert when the cart cannot be loaded', () => {
    const ctrl = TestBed.inject(HttpTestingController);
    ctrl.match((r) => r.url.endsWith('/cart')).forEach((r) =>
      r.flush({ code: 'INTERNAL', message: 'm', traceId: 't-2' }, { status: 500, statusText: 'x' }));
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('ds-alert')?.textContent).toContain('Something went wrong on our side');
  });
});
