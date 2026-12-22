import { readFileSync } from 'fs';
import { resolve } from 'path';
import { RemoteEntryComponent } from './entry.component';

// Contract "selector <-> index.html" (research §3): the standalone index.html boots this selector.
describe('mfe-explore RemoteEntryComponent selector', () => {
  const selector = (RemoteEntryComponent as unknown as { ɵcmp: { selectors: string[][] } }).ɵcmp.selectors[0][0];

  it('is kebab-case app-mfe-explore-entry', () => {
    expect(selector).toBe('app-mfe-explore-entry');
  });

  it('matches the tag in src/index.html', () => {
    const html = readFileSync(resolve(__dirname, '../../index.html'), 'utf8');
    expect(html).toContain(`<${selector}>`);
  });
});
