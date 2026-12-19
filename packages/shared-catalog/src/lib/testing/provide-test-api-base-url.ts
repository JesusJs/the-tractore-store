import { Provider } from '@angular/core';
import { provideApiBaseUrl } from '../api-base-url';

/** Only for tests: provides `API_BASE_URL` so services that inject the URL tokens can be created. */
export function provideTestApiBaseUrl(url = 'http://api.test'): Provider[] {
  return provideApiBaseUrl(url);
}
