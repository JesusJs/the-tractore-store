import { HttpInterceptorFn } from '@angular/common/http';
import { catchError } from 'rxjs/operators';
import { throwError } from 'rxjs';
import { toApiError } from './api-error';

export const httpErrorInterceptor: HttpInterceptorFn = (req, next) => {
  return next(req).pipe(
    catchError((error: unknown) => {
      const apiError = toApiError(error);
      // Log only non-sensitive fields (no body, no headers).
      console.error('[HTTP Global Error Interceptor]:', apiError.status, apiError.code, apiError.traceId ?? '');
      return throwError(() => apiError);
    })
  );
};
