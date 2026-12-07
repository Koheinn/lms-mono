import { CourseStatus } from '@prisma/client';

export function canViewCourseCurriculum(input: {
  status: CourseStatus;
  isOwner: boolean;
  isAdmin: boolean;
  isEnrolled: boolean;
}): boolean {
  if (input.isOwner || input.isAdmin || input.isEnrolled) {
    return true;
  }
  return input.status === CourseStatus.PUBLISHED;
}

/**
 * Lesson media and article body are visible for a preview on a published course,
 * or for the owner, an admin, or an enrolled learner.
 */
export function canViewLessonContent(input: {
  isPreview: boolean;
  courseStatus: CourseStatus;
  isOwner: boolean;
  isAdmin: boolean;
  isEnrolled: boolean;
}): boolean {
  if (input.isOwner || input.isAdmin || input.isEnrolled) {
    return true;
  }
  return input.isPreview && input.courseStatus === CourseStatus.PUBLISHED;
}
