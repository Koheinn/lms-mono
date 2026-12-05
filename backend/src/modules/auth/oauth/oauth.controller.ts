import {
  Controller,
  Get,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { Public } from '../decorators/public.decorator';
import { CsrfOriginGuard } from '../guards/csrf-origin.guard';
import { OAuthService } from './oauth.service';

@ApiTags('auth-oauth')
@Controller('auth')
@UseGuards(CsrfOriginGuard)
export class OAuthController {
  constructor(private readonly oauthService: OAuthService) {}

  @Public()
  @Get('google')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Start Google OAuth (authorization-code + PKCE)',
    description:
      'Redirects the browser to Google. Query `app` selects allowlisted success/failure redirects (`client` default, or `admin`). Tokens are never placed in redirect URLs.',
  })
  @ApiQuery({ name: 'app', required: false, enum: ['admin', 'client'] })
  async googleStart(
    @Query('app') app: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    const { authorizationUrl } = await this.oauthService.beginGoogle(app, response);
    response.redirect(302, authorizationUrl);
  }

  @Public()
  @Get('google/callback')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Google OAuth callback',
    description:
      'Validates state/PKCE/nonce, verifies Google ID token. Login intent creates/resumes a session; link intent attaches the identity to the bound user. Redirects to an allowlisted frontend URL without credentials in the query string.',
  })
  async googleCallback(
    @Query() query: Record<string, string | undefined>,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const redirectTo = await this.oauthService.handleGoogleCallback(
      query,
      request,
      response,
    );
    response.redirect(302, redirectTo);
  }

  @Public()
  @Get('facebook')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Start Facebook OAuth (authorization-code + PKCE)',
    description:
      'Redirects the browser to Facebook. Query `app` selects allowlisted success/failure redirects (`client` default, or `admin`).',
  })
  @ApiQuery({ name: 'app', required: false, enum: ['admin', 'client'] })
  async facebookStart(
    @Query('app') app: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    const { authorizationUrl } = await this.oauthService.beginFacebook(app, response);
    response.redirect(302, authorizationUrl);
  }

  @Public()
  @Get('facebook/callback')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Facebook OAuth callback',
    description:
      'Validates state/PKCE, verifies the access token against the configured app, loads Graph identity. Login intent issues session cookies; link intent attaches the identity to the bound user.',
  })
  async facebookCallback(
    @Query() query: Record<string, string | undefined>,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const redirectTo = await this.oauthService.handleFacebookCallback(
      query,
      request,
      response,
    );
    response.redirect(302, redirectTo);
  }
}
