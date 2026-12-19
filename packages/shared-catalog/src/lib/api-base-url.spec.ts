import { TestBed } from '@angular/core/testing';
import { API_BASE_URL, provideApiBaseUrl } from './api-base-url';

describe('provideApiBaseUrl', () => {
  const resolve = (url: string) => {
    TestBed.configureTestingModule({ providers: [provideApiBaseUrl(url)] });
    return TestBed.inject(API_BASE_URL);
  };

  it.each([
    ['http://localhost:5271', 'http://localhost:5271'],
    ['https://api.example.test', 'https://api.example.test'],
  ])('accepts %s', (input, expected) => {
    expect(resolve(input)).toBe(expected);
  });

  it('removes trailing slashes', () => {
    expect(resolve('https://api.example.test/')).toBe('https://api.example.test');
  });

  it('throws a clear error for an empty URL', () => {
    expect(() => provideApiBaseUrl('')).toThrow(/apiBaseUrl/);
    expect(() => provideApiBaseUrl('   ')).toThrow(/apiBaseUrl/);
  });

  it.each(['/api', 'localhost:5271', 'not a url'])('throws for a non absolute URL: %s', (url) => {
    expect(() => provideApiBaseUrl(url)).toThrow(/apiBaseUrl/);
  });

  it.each(['javascript:alert(1)', 'ftp://host/x', 'file:///etc/passwd'])('throws for a non http(s) scheme: %s', (url) => {
    expect(() => provideApiBaseUrl(url)).toThrow(/apiBaseUrl/);
  });

  it('throws when the URL carries credentials', () => {
    expect(() => provideApiBaseUrl('http://user:pass@host')).toThrow(/apiBaseUrl/);
    expect(() => provideApiBaseUrl('http://user@host')).toThrow(/apiBaseUrl/);
  });

  it('does not echo credentials in the error message', () => {
    try {
      provideApiBaseUrl('http://user:s3cret@host');
    } catch (e) {
      expect((e as Error).message).not.toContain('s3cret');
    }
  });

  it('injecting API_BASE_URL without a provider throws', () => {
    TestBed.configureTestingModule({});
    expect(() => TestBed.inject(API_BASE_URL)).toThrow();
  });
});
