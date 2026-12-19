import { showBootError } from './boot-error';

describe('showBootError', () => {
  let doc: Document;

  beforeEach(() => {
    doc = document.implementation.createHTMLDocument('t');
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  const notices = () => doc.querySelectorAll('[data-boot-error]');

  it('shows the error message as plain text and logs it', () => {
    const err = new Error('Invalid apiBaseUrl');
    showBootError(err, doc);
    expect(notices()).toHaveLength(1);
    expect(notices()[0].textContent).toContain('Invalid apiBaseUrl');
    expect(console.error).toHaveBeenCalled();
  });

  it('does not create nodes from an HTML message', () => {
    showBootError(new Error('<img src=x onerror=alert(1)>'), doc);
    expect(doc.querySelector('img')).toBeNull();
    expect(notices()[0].textContent).toContain('<img src=x onerror=alert(1)>');
  });

  it('is idempotent', () => {
    showBootError(new Error('a'), doc);
    showBootError(new Error('b'), doc);
    expect(notices()).toHaveLength(1);
  });

  it.each([undefined, null, 42, 'text', {}])('does not throw with %p', (v) => {
    expect(() => showBootError(v, doc)).not.toThrow();
    expect(notices()).toHaveLength(1);
  });
});
