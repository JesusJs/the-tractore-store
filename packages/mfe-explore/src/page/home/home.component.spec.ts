import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HomeComponent } from './home.component';
import { provideTestApiBaseUrl } from '@the-tractor-store/shared-catalog';

describe('HomeComponent', () => {
  let component: HomeComponent;
  let fixture: ComponentFixture<HomeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [
        provideTestApiBaseUrl(),
        provideHttpClient(),
        provideHttpClientTesting()
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HomeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

describe('HomeComponent errors (review 002 #2)', () => {
  it('shows an alert with the traceId when the teasers fail', async () => {
    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [provideTestApiBaseUrl(), provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).match((r) => r.url.endsWith('/home')).forEach((r) =>
      r.flush({ code: 'INTERNAL', message: 'm', traceId: 't-home' }, { status: 500, statusText: 'x' }));
    fixture.detectChanges();
    const alert = (fixture.nativeElement as HTMLElement).querySelector('ds-alert');
    expect(alert?.textContent).toContain('Something went wrong on our side');
    expect(alert?.textContent).toContain('t-home');
  });
});
