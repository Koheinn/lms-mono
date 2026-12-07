import { ConflictException, NotFoundException } from '@nestjs/common';
import { CourseStatus, EnrollmentStatus, LessonContentType, UserRole } from '@prisma/client';
import { CurriculumService } from './curriculum.service';
import { canViewCourseCurriculum, canViewLessonContent } from './lesson-access';

describe('lesson access rules', () => {
  it('shows published courses to anonymous viewers and hides drafts', () => {
    expect(
      canViewCourseCurriculum({
        status: CourseStatus.PUBLISHED,
        isOwner: false,
        isAdmin: false,
        isEnrolled: false,
      }),
    ).toBe(true);
    expect(
      canViewCourseCurriculum({
        status: CourseStatus.DRAFT,
        isOwner: false,
        isAdmin: false,
        isEnrolled: false,
      }),
    ).toBe(false);
  });

  it('reveals lesson content for preview, enrollment, ownership, or admin', () => {
    expect(
      canViewLessonContent({
        isPreview: true,
        courseStatus: CourseStatus.PUBLISHED,
        isOwner: false,
        isAdmin: false,
        isEnrolled: false,
      }),
    ).toBe(true);
    expect(
      canViewLessonContent({
        isPreview: false,
        courseStatus: CourseStatus.PUBLISHED,
        isOwner: false,
        isAdmin: false,
        isEnrolled: false,
      }),
    ).toBe(false);
    expect(
      canViewLessonContent({
        isPreview: true,
        courseStatus: CourseStatus.DRAFT,
        isOwner: false,
        isAdmin: false,
        isEnrolled: false,
      }),
    ).toBe(false);
    expect(
      canViewLessonContent({
        isPreview: false,
        courseStatus: CourseStatus.DRAFT,
        isOwner: true,
        isAdmin: false,
        isEnrolled: false,
      }),
    ).toBe(true);
    expect(
      canViewLessonContent({
        isPreview: false,
        courseStatus: CourseStatus.PUBLISHED,
        isOwner: false,
        isAdmin: true,
        isEnrolled: false,
      }),
    ).toBe(true);
    expect(
      canViewLessonContent({
        isPreview: false,
        courseStatus: CourseStatus.ARCHIVED,
        isOwner: false,
        isAdmin: false,
        isEnrolled: true,
      }),
    ).toBe(true);
  });
});

describe('CurriculumService', () => {
  const now = new Date('2026-01-01T00:00:00.000Z');
  const instructor = { id: 'instructor-1', role: UserRole.INSTRUCTOR };
  const student = { id: 'student-1', role: UserRole.STUDENT };

  const prisma = {
    course: { findUnique: jest.fn() },
    enrollment: { findUnique: jest.fn() },
    courseSection: { findFirst: jest.fn(), create: jest.fn() },
  };
  const coursesService = { getOwnedEditableCourse: jest.fn() };
  const service = new CurriculumService(prisma as never, coursesService as never);

  const lesson = (overrides: Record<string, unknown>) => ({
    id: 'lesson-locked',
    sectionId: 'section-1',
    title: 'Locked',
    description: null,
    contentType: LessonContentType.ARTICLE,
    contentUrl: 'https://cdn.example/secret',
    contentBody: 'secret body',
    durationSeconds: 30,
    position: 2,
    isPreview: false,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  });

  const publishedCourse = {
    id: 'course-1',
    instructorId: instructor.id,
    slug: 'intro-ts',
    title: 'Intro',
    status: CourseStatus.PUBLISHED,
    sections: [
      {
        id: 'section-1',
        title: 'Start',
        description: null,
        position: 1,
        lessons: [
          lesson({
            id: 'lesson-preview',
            title: 'Preview',
            position: 1,
            isPreview: true,
            contentType: LessonContentType.VIDEO,
            contentUrl: 'https://cdn.example/preview',
            contentBody: null,
          }),
          lesson({}),
        ],
      },
    ],
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('hides non-preview content from anonymous viewers', async () => {
    prisma.course.findUnique.mockResolvedValue(publishedCourse);

    const result = await service.getCurriculum('intro-ts', null);
    const lessons = result.sections[0].lessons;

    expect(lessons[0].contentUrl).toBe('https://cdn.example/preview');
    expect(lessons[0].locked).toBe(false);
    expect(lessons[1].contentUrl).toBeNull();
    expect(lessons[1].contentBody).toBeNull();
    expect(lessons[1].locked).toBe(true);
    expect(JSON.stringify(result)).not.toContain('secret body');
  });

  it('shows lesson content to an enrolled learner', async () => {
    prisma.course.findUnique.mockResolvedValue(publishedCourse);
    prisma.enrollment.findUnique.mockResolvedValue({ status: EnrollmentStatus.ACTIVE });

    const result = await service.getLesson('intro-ts', 'lesson-locked', student as never);

    expect(result.locked).toBe(false);
    expect(result.contentBody).toBe('secret body');
  });

  it('hides draft curriculum from anonymous viewers', async () => {
    prisma.course.findUnique.mockResolvedValue({
      ...publishedCourse,
      status: CourseStatus.DRAFT,
    });

    await expect(service.getCurriculum('intro-ts', null)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('refuses curriculum edits unless the course is editable by the owner', async () => {
    coursesService.getOwnedEditableCourse.mockRejectedValue(
      new ConflictException({ code: 'COURSE_NOT_EDITABLE' }),
    );

    await expect(
      service.createSection(instructor as never, 'course-1', 'Section'),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'COURSE_NOT_EDITABLE' }),
    });
    expect(prisma.courseSection.create).not.toHaveBeenCalled();
  });
});
