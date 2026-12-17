import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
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
import { Roles } from '../auth/decorators/roles.decorator';
import { CsrfOriginGuard } from '../auth/guards/csrf-origin.guard';
import { EnrollmentDto } from '../enrollments/dto/enrollment.dto';
import { AssignEnrollmentDto } from './dto/assign-enrollment.dto';
import { ListPaymentRequestsQueryDto } from './dto/list-payment-requests.query.dto';
import { PaymentRequestDto } from './dto/payment-request.dto';
import { RejectPaymentRequestDto } from './dto/reject-payment-request.dto';
import { PaymentsService } from './payments.service';

@ApiTags('admin-payment-requests')
@ApiCookieAuth('lms_access')
@Controller('admin')
@Roles(UserRole.ADMIN)
@UseGuards(CsrfOriginGuard)
export class AdminPaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get('payment-requests')
  @ApiOperation({
    summary: 'List payment requests',
    description: 'Admin only. Filter by status and paginate.',
  })
  list(@Query() query: ListPaymentRequestsQueryDto) {
    return this.paymentsService.listForAdmin(query);
  }

  @Post('payment-requests/:id/approve')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Approve a pending payment and enroll the student',
    description:
      'Claims the PENDING request, then creates an enrollment with assignedById and paymentRequestId.',
  })
  @ApiOkResponse({ type: PaymentRequestDto })
  approve(@CurrentUser() reviewer: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.paymentsService.approve(reviewer, id);
  }

  @Post('payment-requests/:id/reject')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Reject a pending payment request' })
  @ApiOkResponse({ type: PaymentRequestDto })
  reject(
    @CurrentUser() reviewer: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectPaymentRequestDto,
  ) {
    return this.paymentsService.reject(reviewer, id, dto);
  }

  @Post('enrollments/assign')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Assign a student to a course without a payment',
    description:
      'For free courses and special cases. Provide studentId or studentEmail plus courseId. Writes an audit log.',
  })
  @ApiCreatedResponse({ type: EnrollmentDto })
  assign(@CurrentUser() actor: User, @Body() dto: AssignEnrollmentDto) {
    return this.paymentsService.assignEnrollment(actor, dto);
  }
}
