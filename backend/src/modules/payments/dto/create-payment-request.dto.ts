import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  Validate,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from 'class-validator';

/** ~1.5MB of URL or data-URL text. */
export const MAX_SCREENSHOT_URL_LENGTH = 1_572_864;

@ValidatorConstraint({ name: 'isScreenshotUrl', async: false })
export class IsScreenshotUrlConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    if (typeof value !== 'string' || value.length === 0 || value.length > MAX_SCREENSHOT_URL_LENGTH) {
      return false;
    }
    if (value.startsWith('data:image/')) {
      return /^data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=\r\n]+$/.test(value);
    }
    try {
      const url = new URL(value);
      return url.protocol === 'https:';
    } catch {
      return false;
    }
  }

  defaultMessage(): string {
    return 'screenshotUrl must be an https URL or a data:image URL up to 1.5MB';
  }
}

export class CreatePaymentRequestDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  courseId!: string;

  @ApiProperty({
    description: 'https image URL or data:image URL. Maximum about 1.5MB of text.',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_SCREENSHOT_URL_LENGTH)
  @Validate(IsScreenshotUrlConstraint)
  screenshotUrl!: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' && value.trim() === '' ? undefined : value))
  @IsString()
  @MaxLength(500)
  transactionNote?: string;
}
