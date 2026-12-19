import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AlertComponent } from './alert.component';

@Component({
  standalone: true,
  imports: [AlertComponent],
  template: `<ds-alert [message]="message" [traceId]="traceId" [severity]="severity" (dismissed)="dismissed = dismissed + 1" />`,
})
class HostComponent {
  message = 'Not enough stock for this item.';
  traceId: string | undefined = 'trace-123';
  severity: 'error' | 'warning' | 'info' = 'error';
  dismissed = 0;
}

describe('AlertComponent (ds-alert)', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('uses role=alert for severity error', () => {
    expect(el().querySelector('[role="alert"]')).not.toBeNull();
    expect(el().querySelector('[role="status"]')).toBeNull();
  });

  it.each(['info', 'warning'] as const)('uses role=status for severity %s', (sev) => {
    host.severity = sev;
    fixture.detectChanges();
    expect(el().querySelector('[role="status"]')).not.toBeNull();
    expect(el().querySelector('[role="alert"]')).toBeNull();
  });

  it('shows the message', () => {
    expect(el().textContent).toContain('Not enough stock for this item.');
  });

  it('shows "Reference: <traceId>" only when it exists', () => {
    expect(el().textContent).toContain('Reference: trace-123');
    host.traceId = undefined;
    fixture.detectChanges();
    expect(el().textContent).not.toContain('Reference');
  });

  it('dismiss is a native, focusable button that emits dismissed on click', () => {
    const btn = el().querySelector('button') as HTMLButtonElement;
    expect(btn).not.toBeNull();
    expect(btn.type).toBe('button');
    expect(btn.getAttribute('aria-label')).toBe('Dismiss');
    expect(btn.getAttribute('tabindex')).not.toBe('-1');
    document.body.appendChild(el());
    btn.focus();
    expect(document.activeElement).toBe(btn);
    btn.click();
    expect(host.dismissed).toBe(1);
    el().remove();
  });

  it('Escape inside the alert emits dismissed; other keys do not', () => {
    const root = el().querySelector('[role="alert"]') as HTMLElement;
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
    expect(host.dismissed).toBe(0);
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(host.dismissed).toBe(1);
  });

  it('does not rely on colour alone: shows the severity label', () => {
    expect(el().textContent).toContain('Error');
    host.severity = 'warning';
    fixture.detectChanges();
    expect(el().textContent).toContain('Warning');
  });

  it('renders the message as text, not HTML', () => {
    host.message = 'bad <b>bold</b>';
    fixture.detectChanges();
    expect(el().querySelector('b')).toBeNull();
    expect(el().textContent).toContain('<b>bold</b>');
  });
});
