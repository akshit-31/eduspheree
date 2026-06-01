import { Controller, Get, Post } from '@nestjs/common';
import { SchoolConfigService } from './school-config.service';

@Controller('school-config')
export class SchoolConfigController {
  constructor(private readonly schoolConfigService: SchoolConfigService) {}

  @Get()
  async getSchoolConfig() {
    return {
      success: true,
      data: await this.schoolConfigService.getConfig(),
    };
  }

  @Post('logo')
  async uploadLogo() {
    return await this.schoolConfigService.uploadLogo();
  }
}
