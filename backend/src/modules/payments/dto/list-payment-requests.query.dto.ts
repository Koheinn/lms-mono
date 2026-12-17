import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentRequestStatus } from '@prisma/client';
import { IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class ListPaymentRequestsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: PaymentRequestStatus })
  @IsOptional()
  @IsEnum(PaymentRequestStatus)
  status?: PaymentRequestStatus;
}
