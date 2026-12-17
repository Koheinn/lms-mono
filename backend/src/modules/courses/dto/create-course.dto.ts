import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CourseDifficulty } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

function emptyToUndefined(value: unknown): unknown {
  if (typeof value === 'string' && value.trim() === '') {
    return undefined;
  }
  return value;
}

export class CreateCourseDto {
  @ApiProperty({ minLength: 3, maxLength: 200 })
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  title!: string;

  @ApiProperty({ minLength: 10, maxLength: 300 })
  @IsString()
  @MinLength(10)
  @MaxLength(300)
  shortDescription!: string;

  @ApiProperty({ minLength: 20, maxLength: 20000 })
  @IsString()
  @MinLength(20)
  @MaxLength(20000)
  description!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  categoryId!: string;

  @ApiPropertyOptional({ format: 'uri' })
  @IsOptional()
  @Transform(({ value }) => emptyToUndefined(value))
  @IsUrl({ require_protocol: true, require_tld: false })
  @MaxLength(2000)
  thumbnailUrl?: string;

  @ApiPropertyOptional({ enum: CourseDifficulty })
  @IsOptional()
  @IsEnum(CourseDifficulty)
  difficulty?: CourseDifficulty;

  @ApiPropertyOptional({ example: 'en', maxLength: 16 })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(16)
  language?: string;

  @ApiPropertyOptional({
    minimum: 0,
    example: 0,
    description: '0 is free self-enroll. A positive amount requires KPay screenshot approval.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9_999_999.99)
  price?: number;

  @ApiPropertyOptional({
    maxLength: 200,
    description: 'Phone or account name students should pay with KPay. Falls back to KPAY_ACCOUNT_HINT.',
  })
  @IsOptional()
  @Transform(({ value }) => emptyToUndefined(value))
  @IsString()
  @MaxLength(200)
  kpayAccountHint?: string;
}
