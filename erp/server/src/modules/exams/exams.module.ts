import { Module } from '@nestjs/common';
import { ExamsController } from './exams.controller';
import { PrismaService } from '../../config/database/prisma.service';
import { ExamsService } from './exams.service';
import { ExamsRepository } from './exams.repository';

@Module({
  controllers: [ExamsController],
  providers: [ExamsService, ExamsRepository, PrismaService],
  exports: [ExamsService],
})
export class ExamsModule {}


