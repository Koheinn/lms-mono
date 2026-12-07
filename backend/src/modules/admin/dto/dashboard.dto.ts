import { ApiProperty } from '@nestjs/swagger';

export class AdminDashboardDto {
  @ApiProperty()
  users!: {
    total: number;
    active: number;
    suspended: number;
    admins: number;
    instructors: number;
    students: number;
  };

  @ApiProperty()
  courses!: {
    total: number;
    draft: number;
    pendingReview: number;
    published: number;
    rejected: number;
    archived: number;
  };

  @ApiProperty()
  enrollments!: {
    total: number;
    active: number;
    completed: number;
    cancelled: number;
  };

  @ApiProperty()
  categories!: {
    total: number;
    active: number;
  };

  @ApiProperty()
  pendingInstructorApplications!: number;
}

export class EnrollmentStatsDto {
  @ApiProperty()
  total!: number;

  @ApiProperty()
  active!: number;

  @ApiProperty()
  completed!: number;

  @ApiProperty()
  cancelled!: number;

  @ApiProperty()
  last30Days!: number;

  @ApiProperty({
    type: 'array',
    items: {
      type: 'object',
      properties: {
        courseId: { type: 'string', format: 'uuid' },
        title: { type: 'string' },
        enrollments: { type: 'number' },
      },
    },
  })
  topCourses!: Array<{ courseId: string; title: string; enrollments: number }>;
}
