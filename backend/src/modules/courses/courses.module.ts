import { Module } from '@nestjs/common';
import { AdminCoursesController } from './admin-courses.controller';
import { CoursesController } from './courses.controller';
import { CoursesService } from './courses.service';
import { InstructorCoursesController } from './instructor-courses.controller';

@Module({
  controllers: [
    CoursesController,
    InstructorCoursesController,
    AdminCoursesController,
  ],
  providers: [CoursesService],
  exports: [CoursesService],
})
export class CoursesModule {}
