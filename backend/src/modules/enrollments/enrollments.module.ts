import { Module } from '@nestjs/common';
import {
  EnrollmentsController,
  InstructorEnrollmentsController,
} from './enrollments.controller';
import { EnrollmentsService } from './enrollments.service';

@Module({
  controllers: [EnrollmentsController, InstructorEnrollmentsController],
  providers: [EnrollmentsService],
  exports: [EnrollmentsService],
})
export class EnrollmentsModule {}
