import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

@Component({
  selector: 'ds-alert',
  standalone: true,
  templateUrl: './alert.component.html',
  styleUrl: './alert.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlertComponent {
  message = input.required<string>();
  traceId = input<string>();
  severity = input<'error' | 'warning' | 'info'>('error');
  dismissed = output<void>();

  protected role = computed(() => (this.severity() === 'error' ? 'alert' : 'status'));
  protected label = computed(() => {
    const s = this.severity();
    return s === 'error' ? 'Error' : s === 'warning' ? 'Warning' : 'Info';
  });
}
