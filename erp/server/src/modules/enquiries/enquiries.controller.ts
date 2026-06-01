import { Controller, Get, Post, Put, Param, Body } from '@nestjs/common';
import { EnquiriesService } from './enquiries.service';

@Controller('enquiries')
export class EnquiriesController {
  constructor(private readonly enquiriesService: EnquiriesService) {}

  @Get()
  async getEnquiries() {
    return { success: true, data: await this.enquiriesService.getEnquiries() };
  }

  @Post()
  async createEnquiry(@Body() dto: any) {
    return { success: true, data: await this.enquiriesService.createEnquiry(dto) };
  }

  @Put(':id')
  async updateEnquiry(@Param('id') id: string, @Body() dto: any) {
    return { success: true, data: await this.enquiriesService.updateEnquiry(id, dto) };
  }

  @Post(':id/follow-up')
  async followUpEnquiry(@Param('id') id: string, @Body() dto: any) {
    return { success: true, data: await this.enquiriesService.followUpEnquiry(id, dto) };
  }
}
