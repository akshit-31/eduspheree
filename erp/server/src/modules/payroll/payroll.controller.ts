import { Controller, Get, Post, Param } from '@nestjs/common';
import { PayrollService } from './payroll.service';

@Controller('payroll')
export class PayrollController {
  constructor(private readonly payrollService: PayrollService) {}

  @Get('my')
  getMyPayroll() {
    return { success: true, data: [] };
  }

  @Get('salary-structures')
  getSalaryStructures() {
    return { success: true, data: [] };
  }

  @Post('generate/:id')
  generatePayroll(@Param('id') id: string) {
    return { success: true, message: 'Payroll generated' };
  }
}
