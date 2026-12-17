import { Module } from '@nestjs/common';
import { AdminExamsController } from './admin-exams.controller';
import { ExamAttemptsService } from './exam-attempts.service';
import { ExamsController } from './exams.controller';
import { ExamsService } from './exams.service';
import {
  InstructorCourseExamsController,
  InstructorExamsController,
} from './instructor-exams.controller';

@Module({
  controllers: [
    InstructorCourseExamsController,
    InstructorExamsController,
    ExamsController,
    AdminExamsController,
  ],
  providers: [ExamsService, ExamAttemptsService],
})
export class ExamsModule {}
