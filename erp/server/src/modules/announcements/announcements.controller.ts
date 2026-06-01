import { Controller, Get, Post, Delete, Param, Body } from '@nestjs/common';
import { AnnouncementsService } from './announcements.service';

@Controller('announcements')
export class AnnouncementsController {
  constructor(private readonly announcementsService: AnnouncementsService) {}

  @Get()
  async getAnnouncements() {
    return { success: true, data: await this.announcementsService.getAnnouncements() };
  }

  @Get('active')
  async getActiveAnnouncements() {
    return { success: true, data: await this.announcementsService.getActiveAnnouncements() };
  }

  @Post()
  async createAnnouncement(@Body() dto: any) {
    return { success: true, data: await this.announcementsService.createAnnouncement(dto) };
  }

  @Delete(':id')
  async deleteAnnouncement(@Param('id') id: string) {
    await this.announcementsService.deleteAnnouncement(id);
    return { success: true, message: 'Announcement deleted' };
  }
}
