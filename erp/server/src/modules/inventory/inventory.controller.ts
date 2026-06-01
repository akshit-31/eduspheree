import { Controller, Get, Post, Put, Body, Param, Query, UseGuards } from '@nestjs/common';
import { InventoryService } from './inventory.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';

@Controller('inventory')
@UseGuards(JwtAuthGuard, RolesGuard)
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get('items')
  async getItems(@Query() query: any) {
    return {
      success: true,
      data: await this.inventoryService.getItems(query),
    };
  }

  @Get('items/:id')
  async getItemById(@Param('id') id: string) {
    return {
      success: true,
      data: await this.inventoryService.getItemById(id),
    };
  }

  @Post('items')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async createItem(@Body() dto: any) {
    return {
      success: true,
      data: await this.inventoryService.createItem(dto),
    };
  }

  @Put('items/:id')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async updateItem(@Param('id') id: string, @Body() dto: any) {
    return {
      success: true,
      data: await this.inventoryService.updateItem(id, dto),
    };
  }

  @Post('movements')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async recordMovement(@Body() dto: any, @CurrentUser() user: any) {
    return {
      success: true,
      data: await this.inventoryService.recordMovement(dto, user.userId),
    };
  }

  @Get('movements')
  async getMovements(@Query() query: any) {
    return {
      success: true,
      data: await this.inventoryService.getMovements(query),
    };
  }

  @Get('low-stock')
  async getLowStock() {
    return {
      success: true,
      data: await this.inventoryService.getLowStock(),
    };
  }

  @Get('summary')
  async getSummary() {
    return {
      success: true,
      data: await this.inventoryService.getSummary(),
    };
  }
}
