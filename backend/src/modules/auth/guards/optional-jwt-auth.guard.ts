import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/**
 * Attaches `request.user` when the access cookie is valid.
 * Missing or invalid cookies stay anonymous so public catalog routes can
 * still reveal preview content.
 */
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  handleRequest<TUser = unknown>(err: unknown, user: TUser | false | null): TUser {
    if (err || !user) {
      return null as TUser;
    }
    return user;
  }
}
