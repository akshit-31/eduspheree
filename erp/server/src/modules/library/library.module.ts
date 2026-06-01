import { Module } from '@nestjs/common';
import { LibraryController } from './library.controller';
import { PrismaService } from '../../config/database/prisma.service';
import { LibraryService } from './library.service';
import { LibraryRepository } from './library.repository';

@Module({
  controllers: [LibraryController],
  providers: [LibraryService, LibraryRepository, PrismaService],
  exports: [LibraryService],
})
export class LibraryModule {}


