import { InjectionToken, Provider } from '@angular/core';

/** Backend origin (no trailing slash). Deliberately has no default value: each app must provide it. */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL');

const fail = (reason: string): never => {
  throw new Error(`Invalid apiBaseUrl: ${reason}. Check the app's environment file.`);
};

/** Validates and normalises `environment.apiBaseUrl`; throws at app start if it is not usable. */
export function provideApiBaseUrl(url: string): Provider[] {
  const raw = (url ?? '').trim();
  if (!raw) fail('it is empty');

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return fail('it must be an absolute http(s) URL');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') fail('the scheme must be http or https');
  if (parsed.username || parsed.password) fail('it must not contain credentials');

  const value = raw.replace(/\/+$/, '');
  return [{ provide: API_BASE_URL, useValue: value }];
}
