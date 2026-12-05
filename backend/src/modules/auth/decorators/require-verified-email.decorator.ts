import { SetMetadata } from '@nestjs/common';

export const REQUIRE_VERIFIED_EMAIL_KEY = 'requireVerifiedEmail';

/**
 * Marks a route as requiring User.emailVerifiedAt to be set.
 * Use for sensitive actions (purchases, instructor applications, password recovery
 * email change, account linking). Basic authenticated access remains allowed without it.
 */
export const RequireVerifiedEmail = () =>
  SetMetadata(REQUIRE_VERIFIED_EMAIL_KEY, true);
