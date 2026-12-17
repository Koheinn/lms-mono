import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class FeaturedInstructorDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  headline!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  bio!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  avatarUrl!: string | null;

  @ApiPropertyOptional({ nullable: true, type: Number })
  featuredOrder!: number | null;

  @ApiProperty({ description: 'Count of this instructor’s published courses.' })
  courseCount!: number;
}
