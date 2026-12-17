import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UserRole, type User } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireVerifiedEmail } from '../auth/decorators/require-verified-email.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CsrfOriginGuard } from '../auth/guards/csrf-origin.guard';
import { CreatePaymentRequestDto } from './dto/create-payment-request.dto';
import { PaymentRequestDto } from './dto/payment-request.dto';
import { PaymentsService } from './payments.service';

@ApiTags('payment-requests')
@ApiCookieAuth('lms_access')
@Controller('payment-requests')
@UseGuards(CsrfOriginGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post()
  @Roles(UserRole.STUDENT)
  @RequireVerifiedEmail()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Submit a KPay screenshot for a paid course',
    description:
      'Students with a verified email. Does not enroll the student. An admin must approve the request.',
  })
  @ApiCreatedResponse({ type: PaymentRequestDto })
  create(@CurrentUser() user: User, @Body() dto: CreatePaymentRequestDto) {
    return this.paymentsService.create(user, dto);
  }

  @Get('me')
  @ApiOperation({ summary: 'List the authenticated student payment requests' })
  @ApiOkResponse({ type: PaymentRequestDto, isArray: true })
  listMine(@CurrentUser() user: User) {
    return this.paymentsService.listMine(user);
  }
}
