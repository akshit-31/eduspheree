import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';

@Injectable()
export class TransportRepository {
  constructor(private prisma: PrismaService) {}

  async createVehicle(data: any) {
    return this.prisma.vehicle.create({ data });
  }

  async getAllVehicles() {
    return this.prisma.vehicle.findMany({
      include: { primaryDriver: true },
    });
  }

  async createRoute(data: any) {
    return this.prisma.transportRoute.create({ data });
  }

  async allocateStudent(data: any) {
    return this.prisma.transportAllocation.create({ data });
  }
}
