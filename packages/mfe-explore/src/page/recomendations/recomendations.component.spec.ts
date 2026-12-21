import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RecomendationsComponent } from './recomendations.component';
import { provideTestApiBaseUrl } from '@the-tractor-store/shared-catalog';

describe('RecomendationsComponent', () => {
  let component: RecomendationsComponent;
  let fixture: ComponentFixture<RecomendationsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RecomendationsComponent],
      providers: [
        provideTestApiBaseUrl(),
        provideHttpClient(),
        provideHttpClientTesting()
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RecomendationsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('a failing load logs only status, code and traceId and stops loading', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const http = TestBed.inject(HttpTestingController);
    http
      .expectOne((r) => r.url.includes('recommendations'))
      .flush({ code: 'INTERNAL_ERROR', message: 'm', traceId: 't-4' }, { status: 500, statusText: 'x' });
    expect(component.isLoading()).toBe(false);
    expect(spy).toHaveBeenCalledWith('Error fetching recommendations:', 500, 'INTERNAL_ERROR', 't-4');
    expect(JSON.stringify(spy.mock.calls)).not.toContain('http');
    spy.mockRestore();
  });
});
