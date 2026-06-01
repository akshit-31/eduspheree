import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { TransportService } from './transport.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';

@Controller('transport')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TransportController {
  constructor(private readonly transportService: TransportService) {}

  // VEHICLES
  @Post('vehicles')
  @Roles(UserRole.ADMIN, UserRole.TRANSPORT_MANAGER, UserRole.SUPER_ADMIN)
  async createVehicle(@Body() dto: any) {
    return {
      success: true,
      data: await this.transportService.createVehicle(dto),
    };
  }

  @Get('vehicles')
  async getAllVehicles() {
    return {
      success: true,
      data: await this.transportService.getAllVehicles(),
    };
  }

  @Get('vehicles/:id')
  async getVehicleById(@Param('id') id: string) {
    return {
      success: true,
      data: await this.transportService.getVehicleById(id),
    };
  }

  @Put('vehicles/:id')
  @Roles(UserRole.ADMIN, UserRole.TRANSPORT_MANAGER, UserRole.SUPER_ADMIN)
  async updateVehicle(@Param('id') id: string, @Body() dto: any) {
    return {
      success: true,
      data: await this.transportService.updateVehicle(id, dto),
    };
  }

  @Delete('vehicles/:id')
  @Roles(UserRole.ADMIN, UserRole.TRANSPORT_MANAGER, UserRole.SUPER_ADMIN)
  async deleteVehicle(@Param('id') id: string) {
    await this.transportService.deleteVehicle(id);
    return {
      success: true,
      message: 'Vehicle deleted successfully',
    };
  }

  @Post('vehicles/:id/fuel')
  @Roles(UserRole.ADMIN, UserRole.TRANSPORT_MANAGER, UserRole.SUPER_ADMIN)
  async recordFuel(@Param('id') id: string, @Body() dto: any) {
    return {
      success: true,
      data: await this.transportService.recordFuel(id, dto),
    };
  }

  @Post('vehicles/:id/maintenance')
  @Roles(UserRole.ADMIN, UserRole.TRANSPORT_MANAGER, UserRole.SUPER_ADMIN)
  async recordMaintenance(@Param('id') id: string, @Body() dto: any) {
    return {
      success: true,
      data: await this.transportService.recordMaintenance(id, dto),
    };
  }

  // ROUTES & STOPS
  @Get('routes')
  async getRoutes(@Query() query: any) {
    return {
      success: true,
      data: await this.transportService.getRoutes(query),
    };
  }

  @Get('routes/:id')
  async getRouteById(@Param('id') id: string) {
    return {
      success: true,
      data: await this.transportService.getRouteById(id),
    };
  }

  @Post('routes')
  @Roles(UserRole.ADMIN, UserRole.TRANSPORT_MANAGER, UserRole.SUPER_ADMIN)
  async createRoute(@Body() dto: any) {
    return {
      success: true,
      data: await this.transportService.createRoute(dto),
    };
  }

  @Put('routes/:id')
  @Roles(UserRole.ADMIN, UserRole.TRANSPORT_MANAGER, UserRole.SUPER_ADMIN)
  async updateRoute(@Param('id') id: string, @Body() dto: any) {
    return {
      success: true,
      data: await this.transportService.updateRoute(id, dto),
    };
  }

  // DRIVERS
  @Get('drivers')
  async getDrivers() {
    return {
      success: true,
      data: await this.transportService.getDrivers(),
    };
  }

  // ALLOCATIONS
  @Post('allocations')
  @Roles(UserRole.ADMIN, UserRole.TRANSPORT_MANAGER, UserRole.SUPER_ADMIN)
  async allocateStudent(@Body() dto: any) {
    return {
      success: true,
      data: await this.transportService.allocateStudent(dto),
    };
  }

  @Get('allocations')
  @Roles(UserRole.ADMIN, UserRole.TRANSPORT_MANAGER, UserRole.SUPER_ADMIN)
  async getAllocations() {
    return {
      success: true,
      data: await this.transportService.getAllocations(),
    };
  }

  @Delete('allocations/:studentId')
  @Roles(UserRole.ADMIN, UserRole.TRANSPORT_MANAGER, UserRole.SUPER_ADMIN)
  async removeAssignment(@Param('studentId') studentId: string) {
    await this.transportService.removeAssignment(studentId);
    return {
      success: true,
      message: 'Student allocation removed successfully',
    };
  }

  // DASHBOARD
  @Get('dashboard/stats')
  @Roles(UserRole.ADMIN, UserRole.TRANSPORT_MANAGER, UserRole.SUPER_ADMIN)
  async getDashboardStats() {
    return {
      success: true,
      data: await this.transportService.getDashboardStats(),
    };
  }

  // STUDENT/PARENT VIEW
  @Get('my-transport')
  async getMyTransport(@CurrentUser() user: any) {
    return {
      success: true,
      data: await this.transportService.getMyTransport(user.userId),
    };
  }

  @Get('active-trip')
  async getActiveTrip() {
    return {
      success: true,
      data: await this.transportService.getActiveTrip(),
    };
  }

  // DRIVER OPS
  @Get('driver/assignment')
  async getDriverAssignment(@CurrentUser() user: any) {
    return {
      success: true,
      data: await this.transportService.getDriverAssignment(user.userId),
    };
  }

  @Post('trips/start')
  async startTrip(@Body() dto: any) {
    return {
      success: true,
      data: await this.transportService.startTrip(dto),
    };
  }

  @Post('trips/:tripId/stop')
  async stopTrip(@Param('tripId') tripId: string) {
    return {
      success: true,
      data: await this.transportService.stopTrip(tripId),
    };
  }

  @Post('trips/location')
  async updateLocation(@Body() dto: any) {
    return {
      success: true,
      data: await this.transportService.updateLocation(dto),
    };
  }

  // SETTINGS
  @Get('settings')
  async getSettings() {
    return {
      success: true,
      data: await this.transportService.getSettings(),
    };
  }

  @Put('settings')
  @Roles(UserRole.ADMIN, UserRole.TRANSPORT_MANAGER, UserRole.SUPER_ADMIN)
  async updateSettings(@Body() dto: any) {
    return {
      success: true,
      data: await this.transportService.updateSettings(dto),
    };
  }
}
