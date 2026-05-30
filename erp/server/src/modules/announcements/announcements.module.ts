import { Module } from '@nestjs/common';
import { AnnouncementsController } from './announcements.controller';
import { PrismaService } from '../../config/database/prisma.service';
import { AnnouncementsService } from './announcements.service';

@Module({
  controllers: [AnnouncementsController],
  providers: [AnnouncementsService, PrismaService]
})
export class AnnouncementsModule {}
