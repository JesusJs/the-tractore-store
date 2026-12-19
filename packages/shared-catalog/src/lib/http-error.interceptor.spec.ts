import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { httpErrorInterceptor } from './http-error.interceptor';
import { ApiError } from './api-error';

describe('httpErrorInterceptor', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;

  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([httpErrorInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    ctrl.verify();
    jest.restoreAllMocks();
  });


  it('passes OK responses through', () => {
    let body: unknown;
    http.get('/x').subscribe((b) => (body = b));
    ctrl.expectOne('/x').flush({ ok: 1 });
    expect(body).toEqual({ ok: 1 });
  });

  it.each([
    [404, 'VARIANT_NOT_FOUND'],
    [409, 'OUT_OF_STOCK'],
  ])('keeps status, code and traceId for %s %s', (status, code) => {
    let caught: unknown;
    http.get('/x').subscribe({ error: (e) => (caught = e) });
    ctrl.expectOne('/x').flush({ code, message: 'm', traceId: 't-9' }, { status, statusText: 'x' });
    expect(caught).toBeInstanceOf(ApiError);
    expect(caught).toMatchObject({ status, code, traceId: 't-9' });
  });

  it('turns a 502 HTML body into a default ApiError', () => {
    let caught: unknown;
    http.get('/x').subscribe({ error: (e) => (caught = e) });
    ctrl.expectOne('/x').flush('<html>Bad gateway</html>', { status: 502, statusText: 'Bad Gateway' });
    expect(caught).toBeInstanceOf(ApiError);
    expect(caught).toMatchObject({ status: 502, code: 'UNKNOWN' });
  });

  it('turns a network failure into status 0', () => {
    let caught: unknown;
    http.get('/x').subscribe({ error: (e) => (caught = e) });
    ctrl.expectOne('/x').error(new ProgressEvent('error'));
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(0);
  });
});
