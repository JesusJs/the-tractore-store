import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CATALOG_API_URL, provideTestApiBaseUrl } from '@the-tractor-store/shared-catalog';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { StoresComponent } from './stores.component';

describe('StoresComponent', () => {
  let component: StoresComponent;
  let fixture: ComponentFixture<StoresComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StoresComponent],
      providers: [
        provideTestApiBaseUrl(),
        provideHttpClient(),
        provideHttpClientTesting()
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(StoresComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('load failures (FR-005)', () => {
    function failWith(fail: (r: ReturnType<HttpTestingController['expectOne']>) => void) {
      const ctrl = TestBed.inject(HttpTestingController);
      fail(ctrl.expectOne((r) => r.url.endsWith('/stores')));
      fixture.detectChanges();
    }

    beforeEach(() => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [StoresComponent],
        providers: [
          provideHttpClient(),
          provideHttpClientTesting(),
          { provide: CATALOG_API_URL, useValue: 'http://api.test/api/v1/catalog' },
        ],
      });
      fixture = TestBed.createComponent(StoresComponent);
      fixture.detectChanges();
    });

    it('shows a generic alert instead of an empty list on 5xx', () => {
      failWith((r) => r.flush({ code: 'INTERNAL', message: 'm', traceId: 't-8' }, { status: 500, statusText: 'x' }));
      const alert = (fixture.nativeElement as HTMLElement).querySelector('ds-alert');
      expect(alert?.textContent).toContain('Something went wrong on our side. Please try again later.');
      expect(alert?.textContent).toContain('Reference: t-8');
    });

    it('shows a connectivity alert when the network is down', () => {
      failWith((r) => r.error(new ProgressEvent('error')));
      expect((fixture.nativeElement as HTMLElement).querySelector('ds-alert')?.textContent).toContain('Cannot reach the server');
    });
  });
});
