import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { CartService } from '@the-tractor-store/shared-catalog';

interface NavItem {
  label: string;
  route: string;
}

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeaderComponent implements OnInit {
  private cartService = inject(CartService);

  public navItems: NavItem[] = [
    { label: 'MACHINES', route: '/mfe_explore/machines' },
    { label: 'STORES',   route: '/mfe_explore/stores'  },
  ];

  public get cartCount(): number {
    return this.cartService.cartCount();
  }

  ngOnInit(): void {
    // Silent on purpose (C1): the pages that load the cart show their own alert.
    this.cartService.loadCart().subscribe({ error: () => undefined });
  }
}
