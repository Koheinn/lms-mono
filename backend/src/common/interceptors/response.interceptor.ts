import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, map } from 'rxjs';

type ApiSuccessResponse<T> = {
  data: T;
  meta: unknown;
};

@Injectable()
export class ResponseInterceptor<T>
  implements NestInterceptor<T, ApiSuccessResponse<T> | T>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiSuccessResponse<T> | T> {
    return next.handle().pipe(
      map((payload) => {
        const response = context.switchToHttp().getResponse<{ statusCode?: number }>();
        if (response.statusCode === 204 || payload === undefined) {
          return payload;
        }

        if (
          payload !== null &&
          typeof payload === 'object' &&
          'data' in payload &&
          'meta' in payload
        ) {
          return payload as unknown as ApiSuccessResponse<T>;
        }

        return {
          data: payload,
          meta: null,
        };
      }),
    );
  }
}
