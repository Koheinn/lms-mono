import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class EmailOnlyDto {
  @ApiProperty({ example: 'sofia@example.com' })
  @IsEmail()
  @MaxLength(255)
  email!: string;
}

export class ConfirmTokenDto {
  @ApiProperty({
    description: 'Raw single-use token from the email link (never logged by the API)',
  })
  @IsString()
  @MinLength(20)
  @MaxLength(200)
  token!: string;
}
