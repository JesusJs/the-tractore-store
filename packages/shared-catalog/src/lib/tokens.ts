import { inject, InjectionToken } from '@angular/core';
import { API_BASE_URL } from './api-base-url';

// All backend URLs derive from API_BASE_URL (environment*.ts, see ADR 0004).
const derived = (name: string, path: string) =>
  new InjectionToken<string>(name, {
    providedIn: 'root',
    factory: () => `${inject(API_BASE_URL)}/api/v1/${path}`,
  });

export const CATALOG_API_URL = derived('CATALOG_API_URL', 'catalog');
export const INVENTORY_API_URL = derived('INVENTORY_API_URL', 'inventory');
export const CART_API_URL = derived('CART_API_URL', 'cart');
export const ORDER_API_URL = derived('ORDER_API_URL', 'orders');
