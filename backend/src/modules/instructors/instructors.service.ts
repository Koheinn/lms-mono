import { Injectable } from '@nestjs/common';
import { CourseStatus, UserAccountStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { FeaturedInstructorDto } from './dto/featured-instructor.dto';

@Injectable()
export class InstructorsService {
  constructor(private readonly prisma: PrismaService) {}

  async listFeatured(): Promise<FeaturedInstructorDto[]> {
    const rows = await this.prisma.user.findMany({
      where: {
        role: UserRole.INSTRUCTOR,
        isFeatured: true,
        status: UserAccountStatus.ACTIVE,
      },
      orderBy: [
        { featuredOrder: { sort: 'asc', nulls: 'last' } },
        { name: 'asc' },
      ],
      take: 24,
      select: {
        id: true,
        name: true,
        headline: true,
        bio: true,
        avatarUrl: true,
        featuredOrder: true,
        _count: {
          select: {
            coursesTaught: { where: { status: CourseStatus.PUBLISHED } },
          },
        },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      headline: row.headline,
      bio: row.bio,
      avatarUrl: row.avatarUrl,
      featuredOrder: row.featuredOrder,
      courseCount: row._count.coursesTaught,
    }));
  }
}
