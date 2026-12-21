// Boot notice (FR-015): an invalid apiBaseUrl must show a visible notice and never bootstrap the app;
// a valid one must bootstrap once and show nothing. Runs the real main.ts -> bootstrap.ts -> app.config.ts chain.
describe('mfe_checkout main.ts boot', () => {
  jest.setTimeout(30000);
  const bootstrapApplication = jest.fn();
  const bootError = () => document.querySelector('[data-boot-error]');

  const waitFor = async (cond: () => boolean) => {
    // Polls until the condition holds (returns at once when it does): the real boot chain can be slow under parallel load.
    for (let i = 0; i < 4000 && !cond(); i++) await new Promise((r) => setTimeout(r, 5));
  };

  async function boot(apiBaseUrl: string): Promise<void> {
    await jest.isolateModulesAsync(async () => {
      jest.doMock('./environments/environment', () => ({ environment: { production: false, apiBaseUrl } }));
      jest.doMock('@angular/platform-browser', () => ({
        ...jest.requireActual('@angular/platform-browser'),
        bootstrapApplication,
      }));
      jest.requireActual('./main'); // side-effect only: main.ts has no exports
      await waitFor(() => bootError() !== null || bootstrapApplication.mock.calls.length > 0);
      await new Promise((r) => setTimeout(r, 20)); // let any trailing catch run
    });
  }

  beforeEach(() => {
    document.body.innerHTML = '';
    bootstrapApplication.mockReset();
    bootstrapApplication.mockResolvedValue(undefined);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.dontMock('./environments/environment');
    jest.dontMock('@angular/platform-browser');
  });

  it('invalid apiBaseUrl: shows the boot notice and does not bootstrap', async () => {
    await boot('');
    const notice = bootError();
    expect(notice).not.toBeNull();
    expect(notice?.getAttribute('role')).toBe('alert');
    expect(notice?.textContent).toContain('The application could not start.');
    expect(notice?.textContent).toContain('Invalid apiBaseUrl');
    expect(bootstrapApplication).not.toHaveBeenCalled();
  });

  it('valid apiBaseUrl: bootstraps once and shows no notice', async () => {
    await boot('http://localhost:5271');
    expect(bootstrapApplication).toHaveBeenCalledTimes(1);
    expect(bootError()).toBeNull();
  });
});
