import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { ApiError, logHttpError, parseApiError, toApiError } from './api-error';

const valid = { code: 'OUT_OF_STOCK', message: 'No stock', details: { sku: 'x' }, traceId: 'abc123' };

describe('parseApiError', () => {
  it('parses a valid object body', () => {
    const e = parseApiError(valid, undefined, 409);
    expect(e).toBeInstanceOf(ApiError);
    expect(e).toMatchObject({ status: 409, code: 'OUT_OF_STOCK', message: 'No stock', traceId: 'abc123', details: { sku: 'x' } });
  });

  it('parses a JSON string body', () => {
    const e = parseApiError(JSON.stringify(valid), undefined, 409);
    expect(e.code).toBe('OUT_OF_STOCK');
    expect(e.traceId).toBe('abc123');
  });

  it('falls back to UNKNOWN for a non-JSON string', () => {
    const e = parseApiError('<html>502</html>', undefined, 502);
    expect(e.code).toBe('UNKNOWN');
    expect(e.status).toBe(502);
    expect(e.message).toBeTruthy();
    expect(e.message).not.toContain('html');
  });

  it('falls back to UNKNOWN for null', () => {
    expect(parseApiError(null, undefined, 500).code).toBe('UNKNOWN');
  });

  it('keeps status 0 for a ProgressEvent (network down)', () => {
    const e = parseApiError(new ProgressEvent('error'), undefined, 0);
    expect(e.status).toBe(0);
    expect(e.code).toBe('UNKNOWN');
  });

  it('uses the X-Trace-Id header when there is no body', () => {
    const headers = new HttpHeaders({ 'X-Trace-Id': 'hdr-1' });
    expect(parseApiError(null, headers, 500).traceId).toBe('hdr-1');
  });

  it('prefers the body traceId over a different header', () => {
    const headers = new HttpHeaders({ 'X-Trace-Id': 'hdr-1' });
    expect(parseApiError(valid, headers, 409).traceId).toBe('abc123');
  });

  it('keeps details only when it is an object', () => {
    expect(parseApiError({ ...valid, details: 'text' }, undefined, 409).details).toBeUndefined();
    expect(parseApiError({ ...valid, details: [1] }, undefined, 409).details).toBeUndefined();
    expect(parseApiError({ code: 'X', message: 'm', traceId: 't' }, undefined, 400).details).toBeUndefined();
  });

  it('is UNKNOWN when the body lacks required fields', () => {
    const e = parseApiError({ foo: 1 }, undefined, 400);
    expect(e.code).toBe('UNKNOWN');
  });

  it('ignores a headers object that throws when read', () => {
    const hostile = { get: () => { throw new Error('boom'); } } as unknown as HttpHeaders;
    expect(parseApiError(null, hostile, 500).traceId).toBeUndefined();
  });

  it('never throws on odd input', () => {
    for (const v of [undefined, 42, [], {}, Symbol('x'), () => 1]) {
      expect(() => parseApiError(v as unknown, undefined, 0)).not.toThrow();
    }
  });
});

describe('toApiError', () => {
  it('converts an HttpErrorResponse', () => {
    const res = new HttpErrorResponse({ status: 404, error: { code: 'VARIANT_NOT_FOUND', message: 'm', traceId: 't1' } });
    expect(toApiError(res)).toMatchObject({ status: 404, code: 'VARIANT_NOT_FOUND', traceId: 't1' });
  });

  it('converts a network failure', () => {
    const res = new HttpErrorResponse({ status: 0, error: new ProgressEvent('error') });
    expect(toApiError(res).status).toBe(0);
  });

  it('returns an ApiError unchanged', () => {
    const e = new ApiError({ status: 500, code: 'X', message: 'm' });
    expect(toApiError(e)).toBe(e);
  });

  it('wraps anything else with defaults', () => {
    const e = toApiError(new Error('boom'));
    expect(e).toBeInstanceOf(ApiError);
    expect(e.code).toBe('UNKNOWN');
    expect(toApiError(undefined)).toBeInstanceOf(ApiError);
  });
});

describe('logHttpError (review 003: no raw HttpErrorResponse in the console)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('logs only label, status, code and traceId', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const err = new HttpErrorResponse({
      status: 409,
      url: 'http://api.test/cart?token=secret',
      headers: new HttpHeaders({ Authorization: 'Bearer secret' }),
      error: { code: 'OUT_OF_STOCK', message: 'No stock', traceId: 't-1' },
    });
    logHttpError('ctx', err);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith('ctx', 409, 'OUT_OF_STOCK', 't-1');
    expect(JSON.stringify(spy.mock.calls)).not.toContain('secret');
  });

  it('uses UNKNOWN and an empty traceId for foreign errors', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    logHttpError('ctx', new Error('boom'));
    expect(spy).toHaveBeenCalledWith('ctx', 0, 'UNKNOWN', '');
  });
});
