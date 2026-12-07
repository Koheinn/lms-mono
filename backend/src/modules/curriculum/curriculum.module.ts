import { Module } from '@nestjs/common';
import { CoursesModule } from '../courses/courses.module';
import { CurriculumController } from './curriculum.controller';
import { CurriculumService } from './curriculum.service';
import { InstructorCurriculumController } from './instructor-curriculum.controller';

@Module({
  imports: [CoursesModule],
  controllers: [CurriculumController, InstructorCurriculumController],
  providers: [CurriculumService],
})
export class CurriculumModule {}
