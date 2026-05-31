import {
  Injectable,
  NotFoundException,
  ConflictException,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { Pool } from 'pg';
import { InjectQueue } from '@nestjs/bull';
import type { Queue } from 'bull';
import { PrismaService } from '../../config/prisma/prisma.module';
import { DatabaseProvisionerService } from '../database-provisioner/database-provisioner.service';
import { CreateSchoolDto, UpdateSchoolDto } from './dto/schools.dto';
import { SchoolDeploymentStatus } from '@prisma/client';

@Injectable()
export class SchoolsService {
  private readonly logger = new Logger(SchoolsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly provisioner: DatabaseProvisionerService,
    @InjectQueue('provisioning') private readonly provisioningQueue: Queue,
  ) {}

  async findAll() {
    return this.prisma.school.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        subscription: true,
      },
    });
  }

  async findOne(id: string) {
    const school = await this.prisma.school.findUnique({
      where: { id },
      include: {
        subscription: true,
        adminUsers: {
          include: {
            adminUser: {
              select: {
                id: true,
                email: true,
                firstName: true,
                lastName: true,
              },
            },
          },
        },
      },
    });

    if (!school) throw new NotFoundException('School not found');
    return school;
  }

  async getActivityLogs(id: string) {
    return this.prisma.auditLog.findMany({
      where: { schoolId: id },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async getUsageStats(id: string) {
    const school = await this.prisma.school.findUnique({ where: { id } });
    if (!school) throw new NotFoundException('School not found');

    if (
      school.deploymentStatus !== SchoolDeploymentStatus.ACTIVE ||
      !school.databaseUrl
    ) {
      return { students: 0, teachers: 0, staff: 0 };
    }

    try {
      const pool = new Pool({ connectionString: school.databaseUrl });

      const [studentsRes, teachersRes, staffRes] = await Promise.all([
        pool.query('SELECT COUNT(*) FROM "Student"'),
        pool.query('SELECT COUNT(*) FROM "Teacher"'),
        pool.query(
          "SELECT COUNT(*) FROM \"User\" WHERE role != 'STUDENT' AND role != 'TEACHER'",
        ),
      ]);

      await pool.end();

      return {
        students: parseInt(studentsRes.rows[0].count, 10),
        teachers: parseInt(teachersRes.rows[0].count, 10),
        staff: parseInt(staffRes.rows[0].count, 10),
      };
    } catch (error) {
      this.logger.error(
        `Failed to fetch usage stats for school ${school.schoolCode}: ${error}`,
      );
      return { students: 0, teachers: 0, staff: 0 };
    }
  }

  async exportSchoolData(id: string) {
    const school = await this.prisma.school.findUnique({ where: { id } });
    if (!school) throw new NotFoundException('School not found');

    // Use environment variable if provided, or fallback to the main database if school's DB isn't ready
    let connectionUrl: string | undefined | null = process.env.EXPORT_DATABASE_URL || school.databaseUrl;
    if (!connectionUrl || connectionUrl === 'pending') {
      connectionUrl = process.env.DATABASE_URL;
    }

    if (!connectionUrl) {
      throw new BadRequestException('Database URL not found in environment or school configuration');
    }

    try {
      const pool = new Pool({ 
        connectionString: connectionUrl,
        ssl: { rejectUnauthorized: false }
      });

      const [usersRes, studentsRes, teachersRes, classesRes, attendanceRes] = await Promise.all([
        pool.query('SELECT * FROM "User"').catch(() => ({ rows: [] })),
        pool.query('SELECT * FROM "Student"').catch(() => ({ rows: [] })),
        pool.query('SELECT * FROM "Teacher"').catch(() => ({ rows: [] })),
        pool.query('SELECT * FROM "Class"').catch(() => ({ rows: [] })), 
        pool.query('SELECT * FROM "Attendance"').catch(() => ({ rows: [] })),
      ]);

      await pool.end();

      return {
        school: {
          id: school.id,
          code: school.schoolCode,
          name: school.name,
          email: school.email,
        },
        data: {
          users: usersRes.rows,
          students: studentsRes.rows,
          teachers: teachersRes.rows,
          classes: classesRes.rows,
          attendance: attendanceRes.rows,
        },
        exportedAt: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error(
        `Failed to export data for school ${school.schoolCode}: ${error}`,
      );
      throw new BadRequestException('Failed to connect to school database for export');
    }
  }

  async create(dto: CreateSchoolDto, currentUserId: string) {
    // Check uniqueness
    const existing = await this.prisma.school.findFirst({
      where: {
        OR: [{ schoolCode: dto.schoolCode }, { email: dto.email }],
      },
    });

    if (existing) {
      throw new ConflictException(
        'School with this code or email already exists',
      );
    }

    // Create school record initially as PROVISIONING
    const school = await this.prisma.school.create({
      data: {
        ...dto,
        databaseName: `pending_${dto.schoolCode.toLowerCase()}`,
        databaseUrl: 'pending',
        deploymentStatus: SchoolDeploymentStatus.PROVISIONING,
        createdBy: currentUserId,
      },
    });

    // Enqueue the heavy provisioning job to BullMQ
    await this.provisioningQueue.add(
      'provision-school-db',
      {
        schoolId: school.id,
        schoolCode: school.schoolCode,
        schoolName: school.name,
        schoolEmail: school.email,
      },
      {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 5000,
        },
      },
    );

    return school;
  }

  async update(id: string, dto: UpdateSchoolDto) {
    const school = await this.prisma.school.findUnique({ where: { id } });
    if (!school) throw new NotFoundException('School not found');

    return this.prisma.school.update({
      where: { id },
      data: dto,
    });
  }

  async activate(id: string) {
    const school = await this.prisma.school.findUnique({ where: { id } });
    if (!school) throw new NotFoundException('School not found');

    return this.prisma.school.update({
      where: { id },
      data: { isActive: true },
    });
  }

  async deactivate(id: string) {
    const school = await this.prisma.school.findUnique({ where: { id } });
    if (!school) throw new NotFoundException('School not found');

    return this.prisma.school.update({
      where: { id },
      data: { isActive: false },
    });
  }

  async remove(id: string) {
    const school = await this.prisma.school.findUnique({ where: { id } });
    if (!school) throw new NotFoundException('School not found');

    // 1. Drop database
    if (school.deploymentStatus === SchoolDeploymentStatus.ACTIVE) {
      await this.provisioner.deprovisionSchoolDatabase(school.databaseName);
    }

    // 2. Delete school record
    await this.prisma.school.delete({ where: { id } });

    return { message: 'School and database deleted successfully' };
  }
}
