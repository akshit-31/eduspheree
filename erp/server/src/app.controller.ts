import { Controller, Get, Query } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }



  @Get('calendar')
  getCalendarEvents(@Query('startDate') startDate: string, @Query('endDate') endDate: string) {
    return {
      success: true,
      events: [],
    };
  }

  @Get('calendar/upcoming')
  getUpcomingCalendarEvents(@Query('limit') limit: string) {
    return {
      success: true,
      events: [],
    };
  }
}
