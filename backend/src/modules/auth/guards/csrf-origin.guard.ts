import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import type { AppConfig } from '../../../config/configuration';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF mitigation for cookie-authenticated browsers:
 * require an Origin (or Referer) that matches the configured CORS allowlist
 * on state-changing requests.
 *
 * CORS alone is not CSRF protection; this guard closes the gap for
 * credentialed cookie calls from allowed frontends.
 */
@Injectable()
export class CsrfOriginGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(request.method.toUpperCase())) {
      return true;
    }

    const allowed = new Set(
      this.configService.getOrThrow<AppConfig['corsOrigins']>('corsOrigins'),
    );
    const origin = request.headers.origin;
    if (origin && allowed.has(origin)) {
      return true;
    }

    const referer = request.headers.referer;
    if (referer) {
      try {
        const refererOrigin = new URL(referer).origin;
        if (allowed.has(refererOrigin)) {
          return true;
        }
      } catch {
        // fall through
      }
    }

    // Allow non-browser clients (no Origin/Referer) such as server-side tests
    // and API tooling. Browsers always send Origin on cross-site credentialed POSTs.
    if (!origin && !referer) {
      return true;
    }

    throw new ForbiddenException({
      code: 'CSRF_ORIGIN_REJECTED',
      message: 'Request origin is not allowed',
    });
  }
}
