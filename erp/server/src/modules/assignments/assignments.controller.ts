import { Controller, Get, Post, Put, Param } from '@nestjs/common';
import { AssignmentsService } from './assignments.service';

@Controller('assignments')
export class AssignmentsController {
  constructor(private readonly assignmentsService: AssignmentsService) {}

  @Get()
  getAssignments() {
    return { success: true, data: [] };
  }

  @Post('submit')
  submitAssignment() {
    return { success: true, message: 'Submitted' };
  }

  @Get('student')
  getStudentAssignments() {
    return { success: true, data: [] };
  }

  @Put('submissions/:id/grade')
  gradeSubmission(@Param('id') id: string) {
    return { success: true, message: 'Graded successfully' };
  }
}
