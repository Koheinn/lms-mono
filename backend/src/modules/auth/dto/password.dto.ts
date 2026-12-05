import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

const passwordRules = {
  min: 8,
  max: 128,
  pattern: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/,
  message: 'password must include uppercase, lowercase, and a number',
};

export class ForgotPasswordDto {
  @ApiProperty({ example: 'sofia@example.com' })
  @IsEmail()
  @MaxLength(255)
  email!: string;
}

export class ResetPasswordDto {
  @ApiProperty()
  @IsString()
  @MinLength(20)
  @MaxLength(200)
  token!: string;

  @ApiProperty({
    example: 'N3w-Str0ng-Pass!',
    description: passwordRules.message,
  })
  @IsString()
  @MinLength(passwordRules.min)
  @MaxLength(passwordRules.max)
  @Matches(passwordRules.pattern, { message: passwordRules.message })
  newPassword!: string;
}

export class ChangePasswordDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(passwordRules.max)
  currentPassword!: string;

  @ApiProperty({
    example: 'N3w-Str0ng-Pass!',
    description: passwordRules.message,
  })
  @IsString()
  @MinLength(passwordRules.min)
  @MaxLength(passwordRules.max)
  @Matches(passwordRules.pattern, { message: passwordRules.message })
  newPassword!: string;
}
