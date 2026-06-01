import { Controller, Get, Post } from '@nestjs/common';
import { GradeScalesService } from './grade-scales.service';

@Controller('grade-scales')
export class GradeScalesController {
  constructor(private readonly gradeScalesService: GradeScalesService) {}

  @Get()
  getGradeScales() {
    return { success: true, data: [] };
  }

  @Post()
  createGradeScale() {
    return { success: true, data: {} };
  }
}
