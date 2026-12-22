import { ApiBaseUrlConfigError } from './api-base-url';
import { showBootError } from './boot-error';

describe('showBootError', () => {
  let doc: Document;

  beforeEach(() => {
    doc = document.implementation.createHTMLDocument('t');
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  const notices = () => doc.querySelectorAll('[data-boot-error]');

  it('shows the message of our own configuration errors as plain text and logs it', () => {
    const err = new ApiBaseUrlConfigError('Invalid apiBaseUrl: it is empty');
    showBootError(err, doc);
    expect(notices()).toHaveLength(1);
    expect(notices()[0].textContent).toContain('Invalid apiBaseUrl: it is empty');
    expect(console.error).toHaveBeenCalled();
  });

  it.each([new Error('internal secret detail'), new TypeError('x is undefined'), 'raw string', { message: 'obj detail' }])(
    'never shows the raw message of a foreign error (%p)',
    (err) => {
      showBootError(err, doc);
      const text = notices()[0].textContent ?? '';
      expect(text).toBe('The application could not start.');
      expect(console.error).toHaveBeenCalledWith(err);
    }
  );

  it('does not create nodes from an HTML message', () => {
    showBootError(new ApiBaseUrlConfigError('<img src=x onerror=alert(1)>'), doc);
    expect(doc.querySelector('img')).toBeNull();
    expect(notices()[0].textContent).toContain('<img src=x onerror=alert(1)>');
  });

  it('is idempotent', () => {
    showBootError(new ApiBaseUrlConfigError('a'), doc);
    showBootError(new ApiBaseUrlConfigError('b'), doc);
    expect(notices()).toHaveLength(1);
  });

  it.each([undefined, null, 42, 'text', {}])('does not throw with %p', (v) => {
    expect(() => showBootError(v, doc)).not.toThrow();
    expect(notices()).toHaveLength(1);
  });
});
