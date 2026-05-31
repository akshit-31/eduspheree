import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../config/prisma/prisma.module';
import { CreateAdminUserDto, UpdateAdminUserDto } from './dto/admin-users.dto';
import * as bcrypt from 'bcrypt';
import { MailerService } from '../mailer/mailer.service';

@Injectable()
export class AdminUsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: MailerService,
  ) {}

  async findAll() {
    return this.prisma.adminUser.findMany({
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        phone: true,
        isActive: true,
        lastLogin: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const user = await this.prisma.adminUser.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        phone: true,
        isActive: true,
        lastLogin: true,
        createdAt: true,
        schools: { include: { school: true } },
      },
    });

    if (!user) throw new NotFoundException('Admin user not found');
    return user;
  }

  async create(dto: CreateAdminUserDto) {
    const existing = await this.prisma.adminUser.findUnique({
      where: { email: dto.email },
    });

    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.adminUser.create({
      data: {
        email: dto.email,
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone: dto.phone,
        role: dto.role,
        password: hashedPassword,
      },
      select: { id: true, email: true, firstName: true, role: true },
    });

    // Send welcome email with the temporary password
    await this.mailer.sendWelcomeEmail(
      user.email,
      user.firstName,
      dto.password,
    );

    return user;
  }

  async update(id: string, dto: UpdateAdminUserDto) {
    const user = await this.prisma.adminUser.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('Admin user not found');

    if (dto.email && dto.email !== user.email) {
      const existing = await this.prisma.adminUser.findUnique({
        where: { email: dto.email },
      });
      if (existing) throw new ConflictException('Email already in use');
    }

    return this.prisma.adminUser.update({
      where: { id },
      data: dto,
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isActive: true,
      },
    });
  }

  async activate(id: string) {
    return this.prisma.adminUser.update({
      where: { id },
      data: { isActive: true },
      select: { id: true, isActive: true },
    });
  }

  async deactivate(id: string, currentUserId: string) {
    if (id === currentUserId) {
      throw new BadRequestException('You cannot deactivate your own account');
    }
    return this.prisma.adminUser.update({
      where: { id },
      data: { isActive: false },
      select: { id: true, isActive: true },
    });
  }

  async remove(id: string, currentUserId: string) {
    if (id === currentUserId) {
      throw new BadRequestException('You cannot delete your own account');
    }
    const user = await this.prisma.adminUser.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('Admin user not found');

    await this.prisma.adminUser.delete({ where: { id } });
    return { message: 'Admin user deleted' };
  }
}
