import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';
import { FuelType, OwnershipType, VehicleStatus, AllocationStatus, TripType, TripStatus } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class TransportService {
  private settingsFilePath = path.join(__dirname, 'settings.json');

  constructor(private prisma: PrismaService) {}

  private getSettingsData() {
    try {
      if (fs.existsSync(this.settingsFilePath)) {
        return JSON.parse(fs.readFileSync(this.settingsFilePath, 'utf8'));
      }
    } catch (e) {
      // fallback
    }
    return {
      gpsUpdateIntervalSeconds: 10,
      overspeedThresholdKmh: 60,
      enableAlerts: true,
      geofenceThreshold: 100,
      strictRouteDeviation: false,
      pushNotifications: true,
      emailSummaries: false,
      autoAttendanceMarking: true,
      maxSpeedKmh: 80,
    };
  }

  private saveSettingsData(settings: any) {
    try {
      fs.writeFileSync(this.settingsFilePath, JSON.stringify(settings, null, 2), 'utf8');
    } catch (e) {
      // ignore
    }
  }

  async createVehicle(dto: any) {
    const data = {
      registrationNumber: dto.registrationNumber,
      name: dto.name || `Vehicle ${dto.registrationNumber}`,
      make: dto.make || 'Tata',
      model: dto.model || 'Bus',
      year: parseInt(dto.year || new Date().getFullYear(), 10),
      capacity: parseInt(dto.capacity || 40, 10),
      fuelType: (dto.fuelType || 'DIESEL') as FuelType,
      ownershipType: (dto.ownershipType || 'SCHOOL_OWNED') as OwnershipType,
      status: (dto.status || 'ACTIVE') as VehicleStatus,
      driverId: dto.driverId || null,
      color: dto.color || null,
      chassisNumber: dto.chassisNumber || null,
      engineNumber: dto.engineNumber || null,
      insuranceExpiry: dto.insuranceExpiry ? new Date(dto.insuranceExpiry) : null,
      fitnessExpiry: dto.fitnessExpiry ? new Date(dto.fitnessExpiry) : null,
      permitExpiry: dto.permitExpiry ? new Date(dto.permitExpiry) : null,
      pucExpiry: dto.pucExpiry ? new Date(dto.pucExpiry) : null,
      odometerReading: parseFloat(dto.odometerReading || 0),
    };

    return this.prisma.vehicle.create({
      data,
      include: { primaryDriver: true },
    });
  }

  async getAllVehicles() {
    return this.prisma.vehicle.findMany({
      include: { primaryDriver: { include: { user: true } } },
      orderBy: { registrationNumber: 'asc' },
    });
  }

  async getVehicleById(id: string) {
    const vehicle = await this.prisma.vehicle.findUnique({
      where: { id },
      include: {
        primaryDriver: { include: { user: true } },
        fuelLogs: { orderBy: { date: 'desc' } },
        maintenanceLogs: { orderBy: { serviceDate: 'desc' } },
      },
    });
    if (!vehicle) throw new NotFoundException('Vehicle not found');
    return vehicle;
  }

  async updateVehicle(id: string, updates: any) {
    const data: any = { ...updates };
    if (data.capacity !== undefined) data.capacity = parseInt(data.capacity, 10);
    if (data.year !== undefined) data.year = parseInt(data.year, 10);
    if (data.odometerReading !== undefined) data.odometerReading = parseFloat(data.odometerReading);
    if (data.insuranceExpiry) data.insuranceExpiry = new Date(data.insuranceExpiry);
    if (data.fitnessExpiry) data.fitnessExpiry = new Date(data.fitnessExpiry);
    if (data.permitExpiry) data.permitExpiry = new Date(data.permitExpiry);
    if (data.pucExpiry) data.pucExpiry = new Date(data.pucExpiry);

    return this.prisma.vehicle.update({
      where: { id },
      data,
      include: { primaryDriver: true },
    });
  }

  async deleteVehicle(id: string) {
    return this.prisma.vehicle.delete({ where: { id } });
  }

  async getRoutes(params: any = {}) {
    return this.prisma.transportRoute.findMany({
      include: { stops: { orderBy: { order: 'asc' } } },
      orderBy: { name: 'asc' },
    });
  }

  async getRouteById(id: string) {
    const route = await this.prisma.transportRoute.findUnique({
      where: { id },
      include: { stops: { orderBy: { order: 'asc' } } },
    });
    if (!route) throw new NotFoundException('Route not found');
    return route;
  }

  async createRoute(dto: any) {
    const { stops, ...rest } = dto;
    return this.prisma.transportRoute.create({
      data: {
        name: rest.name,
        colorCode: rest.colorCode || '#FFD700',
        startLocation: rest.startLocation || '',
        endLocation: rest.endLocation || '',
        totalDistance: parseFloat(rest.distance || rest.totalDistance || 0),
        stops: stops ? {
          create: stops.map((stop: any, index: number) => ({
            name: stop.name,
            latitude: parseFloat(stop.latitude || 0),
            longitude: parseFloat(stop.longitude || 0),
            arrivalTime: stop.arrivalTime || stop.pickupTime || stop.dropTime || '08:00 AM',
            order: stop.order !== undefined ? parseInt(stop.order, 10) : index,
            radius: parseInt(stop.radius || 100, 10),
          })),
        } : undefined,
      },
      include: { stops: true },
    });
  }

  async updateRoute(id: string, updates: any) {
    const { stops, ...rest } = updates;

    if (stops) {
      await this.prisma.routeStop.deleteMany({ where: { routeId: id } });
    }

    return this.prisma.transportRoute.update({
      where: { id },
      data: {
        name: rest.name,
        colorCode: rest.colorCode,
        startLocation: rest.startLocation,
        endLocation: rest.endLocation,
        totalDistance: rest.distance || rest.totalDistance ? parseFloat(rest.distance || rest.totalDistance) : undefined,
        stops: stops ? {
          create: stops.map((stop: any, index: number) => ({
            name: stop.name,
            latitude: parseFloat(stop.latitude || 0),
            longitude: parseFloat(stop.longitude || 0),
            arrivalTime: stop.arrivalTime || stop.pickupTime || stop.dropTime || '08:00 AM',
            order: stop.order !== undefined ? parseInt(stop.order, 10) : index,
            radius: parseInt(stop.radius || 100, 10),
          })),
        } : undefined,
      },
      include: { stops: true },
    });
  }

  async getDrivers() {
    return this.prisma.staff.findMany({
      where: {
        user: { isActive: true },
        // we can filter by designation if it exists, or just return all staff members
      },
      include: { user: true },
    });
  }

  async allocateStudent(dto: any) {
    const { studentId, routeId, stopId, academicYearId, status } = dto;
    return this.prisma.transportAllocation.upsert({
      where: { studentId },
      update: { routeId, stopId, academicYearId, status: (status || 'ACTIVE') as AllocationStatus },
      create: { studentId, routeId, stopId, academicYearId, status: (status || 'ACTIVE') as AllocationStatus },
    });
  }

  async removeAssignment(studentId: string) {
    return this.prisma.transportAllocation.delete({
      where: { studentId },
    });
  }

  async getAllocations() {
    return this.prisma.transportAllocation.findMany({
      include: {
        student: { include: { user: true } },
        route: true,
        stop: true,
      },
    });
  }

  async getActiveTrips() {
    return this.prisma.transportTrip.findMany({
      where: { status: 'IN_PROGRESS' },
      include: { vehicle: true, route: true },
    });
  }

  async getDashboardStats() {
    const totalVehicles = await this.prisma.vehicle.count();
    const activeTrips = await this.prisma.transportTrip.count({ where: { status: 'IN_PROGRESS' } });
    const totalRoutes = await this.prisma.transportRoute.count();
    const allocatedStudents = await this.prisma.transportAllocation.count({ where: { status: 'ACTIVE' } });

    return { totalVehicles, activeTrips, totalRoutes, allocatedStudents };
  }

  async recordFuel(id: string, dto: any) {
    return this.prisma.vehicleFuelLog.create({
      data: {
        vehicleId: id,
        date: dto.date ? new Date(dto.date) : new Date(),
        quantity: parseFloat(dto.quantity || 0),
        amount: parseFloat(dto.cost || dto.amount || 0),
        odometerReading: parseFloat(dto.odometer || dto.odometerReading || 0),
      },
    });
  }

  async recordMaintenance(id: string, dto: any) {
    return this.prisma.vehicleMaintenance.create({
      data: {
        vehicleId: id,
        serviceDate: dto.serviceDate || dto.date ? new Date(dto.serviceDate || dto.date) : new Date(),
        serviceType: dto.serviceType || 'General Service',
        cost: parseFloat(dto.cost || 0),
        odometerReading: parseFloat(dto.odometerReading || dto.odometer || 0),
        description: dto.description || '',
      },
    });
  }

  async getMyTransport(userId: string) {
    const student = await this.prisma.student.findUnique({ where: { userId } });
    if (!student) return null;
    return this.prisma.transportAllocation.findUnique({
      where: { studentId: student.id },
      include: { route: { include: { stops: true } }, stop: true },
    });
  }

  async getActiveTrip() {
    const trip = await this.prisma.transportTrip.findFirst({
      where: { status: 'IN_PROGRESS' },
      include: { vehicle: true, route: { include: { stops: true } } },
    });
    return trip;
  }

  async getDriverAssignment(userId: string) {
    const staff = await this.prisma.staff.findUnique({
      where: { userId },
    });
    if (!staff) return null;

    const vehicle = await this.prisma.vehicle.findFirst({
      where: { driverId: staff.id },
    });
    if (!vehicle) return null;

    const activeTrip = await this.prisma.transportTrip.findFirst({
      where: { vehicleId: vehicle.id, status: 'IN_PROGRESS' },
      include: { route: { include: { stops: true } } },
    });

    return {
      vehicle,
      activeTrip,
    };
  }

  async startTrip(dto: any) {
    const { routeId, vehicleId, tripType, type } = dto;
    const resolvedType = (type || tripType || 'PICKUP') as TripType;

    return this.prisma.transportTrip.create({
      data: {
        routeId,
        vehicleId,
        type: resolvedType,
        status: 'IN_PROGRESS',
        actualStartTime: new Date(),
      },
    });
  }

  async stopTrip(tripId: string) {
    return this.prisma.transportTrip.update({
      where: { id: tripId },
      data: {
        status: 'COMPLETED',
        actualEndTime: new Date(),
      },
    });
  }

  async updateLocation(dto: any) {
    const { tripId, latitude, longitude, speed } = dto;
    const trip = await this.prisma.transportTrip.findUnique({ where: { id: tripId } });
    if (!trip) throw new NotFoundException('Trip not found');

    return this.prisma.vehicleLocation.create({
      data: {
        tripId,
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        speed: speed ? parseFloat(speed) : null,
      },
    });
  }

  async getSettings() {
    return this.getSettingsData();
  }

  async updateSettings(settings: any) {
    const current = this.getSettingsData();
    const updated = { ...current, ...settings };
    this.saveSettingsData(updated);
    return updated;
  }
}
