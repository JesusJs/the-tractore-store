import { HttpErrorResponse } from '@angular/common/http';
import { ApiBaseUrlConfigError } from './api-base-url';
import { ApiError, logHttpError } from './api-error';

/** Shows a visible, plain-text notice when the app fails to start (e.g. invalid `apiBaseUrl`). */
export function showBootError(err: unknown, doc: Document = document): void {
  // An HTTP failure never goes to the console whole (URL, headers, body); other errors keep their stack.
  if (err instanceof HttpErrorResponse || err instanceof ApiError) logHttpError('[boot]', err);
  else console.error(err);
  if (doc.querySelector('[data-boot-error]')) return;

  // Only our own configuration errors may surface their message; anything else stays in the console.
  const own = err instanceof ApiBaseUrlConfigError || (err instanceof Error && err.name === 'ApiBaseUrlConfigError');
  const detail = own ? (err as Error).message : '';
  const box = doc.createElement('div');
  box.setAttribute('data-boot-error', '');
  box.setAttribute('role', 'alert');
  box.style.cssText = 'margin:1rem;padding:1rem;border:2px solid #c00;font-family:sans-serif';
  box.textContent = `The application could not start.${detail ? ` ${detail}` : ''}`;
  doc.body.appendChild(box);
}
