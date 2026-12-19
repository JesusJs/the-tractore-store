/** Shows a visible, plain-text notice when the app fails to start (e.g. invalid `apiBaseUrl`). */
export function showBootError(err: unknown, doc: Document = document): void {
  console.error(err);
  if (doc.querySelector('[data-boot-error]')) return;

  const detail = err instanceof Error ? err.message : '';
  const box = doc.createElement('div');
  box.setAttribute('data-boot-error', '');
  box.setAttribute('role', 'alert');
  box.style.cssText = 'margin:1rem;padding:1rem;border:2px solid #c00;font-family:sans-serif';
  box.textContent = `The application could not start.${detail ? ` ${detail}` : ''}`;
  doc.body.appendChild(box);
}
