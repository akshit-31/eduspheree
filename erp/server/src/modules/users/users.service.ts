import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async findAll(params: any) {
    // Basic implementation, can add pagination/filtering later
    return this.prisma.user.findMany({
      take: params.limit ? parseInt(params.limit) : 50,
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isActive: true,
        avatar: true,
      }
    });
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isActive: true,
        avatar: true,
        qrCode: true,
        qrIssued: true,
      }
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async update(id: string, updates: any) {
    return this.prisma.user.update({
      where: { id },
      data: updates,
    });
  }

  async updateRoles(id: string, roles: any) {
    return this.prisma.user.update({
      where: { id },
      data: { role: roles.role },
    });
  }

  async updateAvatar(id: string, file: any) {
    // Placeholder for actual file upload logic
    return { id, avatar: 'avatar-url' };
  }

  async changePassword(userId: string, data: any) {
    // Placeholder for actual password change logic
    return { success: true, message: 'Password changed successfully' };
  }

  async updateQrStatus(id: string, status: any) {
    // Placeholder
    return { id, qrStatus: status.issued };
  }

  async regenerateQr(id: string) {
    // Placeholder
    return { id, qrCode: 'new-qr-code-string' };
  }
}
