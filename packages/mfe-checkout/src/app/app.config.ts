import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { appRoutes } from './app.routes';
import { httpErrorInterceptor, provideApiBaseUrl } from '@the-tractor-store/shared-catalog';
import { environment } from '../environments/environment';

export const appConfig: ApplicationConfig = {
  providers: [
    provideApiBaseUrl(environment.apiBaseUrl, environment.production),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(appRoutes),
    provideHttpClient(withInterceptors([httpErrorInterceptor])),
  ],
};
