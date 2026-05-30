import { Module } from '@nestjs/common';
import { ScannersController } from './scanners.controller';
import { ScannersService } from './scanners.service';
import { ScannersRepository } from './scanners.repository';

@Module({
  controllers: [ScannersController],
  providers: [ScannersService, ScannersRepository],
  exports: [ScannersService],
})
export class ScannersModule {}
