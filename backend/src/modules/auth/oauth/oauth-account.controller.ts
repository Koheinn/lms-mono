import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { User } from '@prisma/client';
import type { Request, Response } from 'express';
import { CurrentUser } from '../decorators/current-user.decorator';
import { CsrfOriginGuard } from '../guards/csrf-origin.guard';
import { OAuthAccountService } from './oauth-account.service';

@ApiTags('auth-oauth')
@ApiCookieAuth('lms_access')
@Controller('auth/oauth')
@UseGuards(CsrfOriginGuard)
export class OAuthAccountController {
  constructor(private readonly oauthAccountService: OAuthAccountService) {}

  @Get('accounts')
  @ApiOperation({
    summary: 'List linked OAuth providers for the current user',
    description: 'Returns provider names and link timestamps only — no OAuth tokens.',
  })
  async listAccounts(@CurrentUser() user: User) {
    return this.oauthAccountService.listLinkedAccounts(user.id);
  }

  @Post(':provider/link')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Start authenticated OAuth account linking',
    description:
      'Requires a recent authentication cookie (`lms_reauth`). Reuses the same provider callback URLs as login; state carries a distinct `link` intent bound to this user. Returns an authorization URL for the browser to navigate.',
  })
  @ApiParam({ name: 'provider', enum: ['google', 'facebook'] })
  @ApiQuery({ name: 'app', required: false, enum: ['admin', 'client'] })
  @ApiOkResponse({
    schema: {
      type: 'object',
      properties: {
        authorizationUrl: { type: 'string' },
      },
    },
  })
  async beginLink(
    @CurrentUser() user: User,
    @Param('provider') provider: string,
    @Query('app') app: string | undefined,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.oauthAccountService.beginLink(
      user.id,
      provider,
      app,
      request,
      response,
    );
    return { authorizationUrl: result.authorizationUrl };
  }

  @Delete('accounts/:provider')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Unlink an OAuth provider',
    description:
      'Requires recent authentication. Rejects unlinking the last usable authentication method. Does not delete the LMS user.',
  })
  @ApiParam({ name: 'provider', enum: ['google', 'facebook'] })
  async unlink(
    @CurrentUser() user: User,
    @Param('provider') provider: string,
    @Req() request: Request,
  ) {
    return this.oauthAccountService.unlink(user.id, provider, request);
  }
}
