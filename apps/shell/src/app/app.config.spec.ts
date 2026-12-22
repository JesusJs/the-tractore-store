import { TestBed } from '@angular/core/testing';
import { API_BASE_URL, CART_API_URL } from '@the-tractor-store/shared-catalog';
import { appConfig } from './app.config';
import { environment } from '../environments/environment';

describe('shell appConfig', () => {
  it('provides API_BASE_URL from the environment file and derives the URL tokens from it', () => {
    TestBed.configureTestingModule({ providers: appConfig.providers });
    expect(TestBed.inject(API_BASE_URL)).toBe(environment.apiBaseUrl.replace(/\/+$/, ''));
    expect(TestBed.inject(CART_API_URL)).toBe(`${environment.apiBaseUrl.replace(/\/+$/, '')}/api/v1/cart`);
  });
});
