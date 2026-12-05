import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class ReauthDto {
  @ApiProperty({ description: 'Current account password for step-up authentication' })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;
}
