import { Module } from '@nestjs/common';
import { ReportCardsController } from './report-cards.controller';
import { PrismaService } from '../../config/database/prisma.service';
import { ReportCardsService } from './report-cards.service';

@Module({
  controllers: [ReportCardsController],
  providers: [ReportCardsService, PrismaService]
})
export class ReportCardsModule {}


