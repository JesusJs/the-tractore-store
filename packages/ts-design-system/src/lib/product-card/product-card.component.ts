import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'ds-product-card',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './product-card.component.html',
  styleUrl: './product-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductCardComponent {

  id = input.required<string>();
  title = input.required<string>();
  brand = input<string>('Tractor Store');
  price = input.required<number>();
  image = input<string>('');
  variants = input<string[]>([]);
  description = input<string>('');
}
