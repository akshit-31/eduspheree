import { Module } from '@nestjs/common';
import { TransportController } from './transport.controller';
import { PrismaService } from '../../config/database/prisma.service';
import { TransportService } from './transport.service';
import { TransportRepository } from './transport.repository';

@Module({
  controllers: [TransportController],
  providers: [TransportService, TransportRepository, PrismaService],
  exports: [TransportService],
})
export class TransportModule {}


