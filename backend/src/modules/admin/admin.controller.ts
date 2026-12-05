import { Controller, Get } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';

/**
 * Minimal admin probe used to verify role guards.
 * Not a role-management API.
 */
@ApiTags('admin')
@ApiCookieAuth('lms_access')
@Controller('admin')
export class AdminController {
  @Get('ping')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Admin connectivity probe (ADMIN role required)' })
  @ApiOkResponse({
    schema: {
      example: { ok: true, scope: 'admin' },
    },
  })
  ping() {
    return { ok: true, scope: 'admin' };
  }
}
