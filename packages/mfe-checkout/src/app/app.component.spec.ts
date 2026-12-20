import { readFileSync } from 'fs';
import { resolve } from 'path';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app.component';

// Root of the standalone boot of mfe_checkout: only hosts the routes (FR-012).
describe('mfe-checkout AppComponent', () => {
  const selector = (AppComponent as unknown as { ɵcmp: { selectors: string[][] } }).ɵcmp.selectors[0][0];

  it('selector is kebab-case app-mfe-checkout-entry', () => {
    expect(selector).toBe('app-mfe-checkout-entry');
  });

  it('selector matches the tag in src/index.html (contract moved from the removed duplicate checkout spec)', () => {
    const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
    expect(html).toContain(`<${selector}>`);
  });

  it('its template hosts a <router-outlet> and nothing else', () => {
    TestBed.configureTestingModule({ imports: [AppComponent], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('router-outlet')).not.toBeNull();
    expect(el.querySelector('form, button, input')).toBeNull();
  });
});
