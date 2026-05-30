import { Controller, Get, Post, Put, Param, Body } from '@nestjs/common';
import { ReportCardsService } from './report-cards.service';

@Controller('report-cards')
export class ReportCardsController {
  constructor(private readonly reportCardsService: ReportCardsService) {}

  @Get('templates')
  async getTemplates() {
    return { success: true, data: await this.reportCardsService.getTemplates() };
  }

  @Post('generate')
  async generateReportCards(@Body() dto: any) {
    return { success: true, data: await this.reportCardsService.generateReportCards(dto) };
  }

  @Post('publish')
  async publishReportCards(@Body() dto: any) {
    return { success: true, data: await this.reportCardsService.publishReportCards(dto) };
  }

  @Put(':id/approve')
  async approveReportCard(@Param('id') id: string) {
    return { success: true, data: await this.reportCardsService.approveReportCard(id) };
  }

  @Put(':id/reject')
  async rejectReportCard(@Param('id') id: string, @Body() dto: any) {
    return { success: true, data: await this.reportCardsService.rejectReportCard(id, dto?.reason) };
  }
}
