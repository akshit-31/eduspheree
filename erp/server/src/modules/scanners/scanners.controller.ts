import { Controller, Get, Post, Body, UseGuards } from '@nestjs/common';
import { ScannersService } from './scanners.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

@Controller('scanners')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ScannersController {
  constructor(private readonly scannersService: ScannersService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async createScanner(@Body() dto: any) {
    return {
      success: true,
      data: await this.scannersService.createScanner(dto),
    };
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async getAllScanners() {
    return {
      success: true,
      data: await this.scannersService.getAllScanners(),
    };
  }
}
