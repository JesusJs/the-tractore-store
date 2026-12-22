import { InjectionToken, Provider } from '@angular/core';

/** Backend origin (no trailing slash). Deliberately has no default value: each app must provide it. */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL');

/** Our own, safe-to-display configuration error (its message may be shown in the boot notice). */
export class ApiBaseUrlConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ApiBaseUrlConfigError';
  }
}

const fail = (reason: string): never => {
  throw new ApiBaseUrlConfigError(`Invalid apiBaseUrl: ${reason}. Check the app's environment file.`);
};

/**
 * Validates and normalises `environment.apiBaseUrl`; throws at app start if it is not usable.
 * In production only https is accepted (the session cookie must never travel in clear text).
 */
export function provideApiBaseUrl(url: string, production = false): Provider[] {
  const raw = (url ?? '').trim();
  if (!raw) fail('it is empty');

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return fail('it must be an absolute http(s) URL');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') fail('the scheme must be http or https');
  if (production && parsed.protocol !== 'https:') fail('production requires an https URL');
  if (parsed.username || parsed.password) fail('it must not contain credentials');
  if (parsed.search || parsed.hash) fail('it must not contain a query or a fragment');

  // Built from the parsed URL, so what is used is exactly what was validated.
  const value = `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
  return [{ provide: API_BASE_URL, useValue: value }];
}
