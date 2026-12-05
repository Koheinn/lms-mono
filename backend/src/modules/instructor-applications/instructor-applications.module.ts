import { Module } from '@nestjs/common';
import { AdminInstructorApplicationsController } from './admin-instructor-applications.controller';
import { InstructorApplicationsController } from './instructor-applications.controller';
import { InstructorApplicationsService } from './instructor-applications.service';

@Module({
  controllers: [
    InstructorApplicationsController,
    AdminInstructorApplicationsController,
  ],
  providers: [InstructorApplicationsService],
  exports: [InstructorApplicationsService],
})
export class InstructorApplicationsModule {}
