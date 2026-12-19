import { existsSync, readFileSync } from 'fs';
import { resolve } from 'path';

const root = resolve(__dirname, '../../../..');
const apps = ['apps/shell', 'packages/mfe-explore', 'packages/mfe-decide', 'packages/mfe-checkout'];
const files = (name: string) => apps.map((a) => resolve(root, a, 'src/environments', name));
const apiBaseUrl = (file: string) => /apiBaseUrl:\s*'([^']*)'/.exec(readFileSync(file, 'utf8'))?.[1];

describe('environment files', () => {
  it.each(['environment.ts', 'environment.prod.ts'])('%s exists in the 4 apps', (name) => {
    for (const f of files(name)) expect(existsSync(f)).toBe(true);
  });

  it.each(['environment.ts', 'environment.prod.ts'])('%s has the same apiBaseUrl in the 4 apps', (name) => {
    const values = files(name).map(apiBaseUrl);
    expect(values.every((v) => v !== undefined)).toBe(true);
    expect(new Set(values).size).toBe(1);
  });

  it('local points to the dev backend and prod is empty until C6', () => {
    expect(apiBaseUrl(files('environment.ts')[0])).toBe('http://localhost:5271');
    expect(apiBaseUrl(files('environment.prod.ts')[0])).toBe('');
  });

  it('flags production correctly', () => {
    for (const f of files('environment.ts')) expect(readFileSync(f, 'utf8')).toMatch(/production:\s*false/);
    for (const f of files('environment.prod.ts')) expect(readFileSync(f, 'utf8')).toMatch(/production:\s*true/);
  });

  it('contains no secret-like keys', () => {
    for (const f of [...files('environment.ts'), ...files('environment.prod.ts')]) {
      const keys = [...readFileSync(f, 'utf8').matchAll(/^\s*([A-Za-z_]+)\s*:/gm)].map((m) => m[1]);
      for (const k of keys) expect(k).not.toMatch(/password|secret|token|key/i);
    }
  });
});
