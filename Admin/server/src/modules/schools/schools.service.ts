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
import * as xlsx from 'xlsx';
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

  async exportSchoolData(id: string, exportType?: string, classId?: string): Promise<Buffer> {
    const school = await this.prisma.school.findUnique({ where: { id } });
    if (!school) throw new NotFoundException('School not found');

    // Use only the school's own databaseUrl
    const connectionUrl = school.databaseUrl;
    
    if (!connectionUrl || connectionUrl === 'pending') {
      throw new BadRequestException('School database is not fully provisioned yet');
    }

    try {
      const pool = new Pool({ 
        connectionString: connectionUrl,
        ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : undefined
      });

      const workbook = xlsx.utils.book_new();

      // Determine what to fetch
      const fetchStudents = !exportType || exportType === 'both' || exportType === 'students';
      const fetchTeachers = !exportType || exportType === 'both' || exportType === 'teachers';

      // Fetch Student Data
      if (fetchStudents) {
        try {
          const studentQuery = `
            SELECT 
              u."firstName" || ' ' || u."lastName" AS "Name",
              u.phone AS "Phone Number",
              COALESCE(s."permanentAddress", u.address) AS "Address",
              c.name AS "Class",
              sec.name AS "Section",
              STRING_AGG(p."firstName" || ' ' || COALESCE(p."lastName", '') || ' (' || sp.relationship || ')', ', ') AS "Parent Names",
              STRING_AGG(p.phone, ', ') AS "Parent Phones"
            FROM "Student" s
            JOIN "User" u ON s."userId" = u.id
            LEFT JOIN "Class" c ON s."currentClassId" = c.id
            LEFT JOIN "Section" sec ON s."sectionId" = sec.id
            LEFT JOIN "StudentParent" sp ON s.id = sp."studentId"
            LEFT JOIN "Parent" p ON sp."parentId" = p.id
            ${classId ? 'WHERE c.id = $1' : ''}
            GROUP BY s.id, u.id, c.id, sec.id
            ORDER BY u."firstName"
          `;
          
          const params = classId ? [classId] : [];
          const studentRes = await pool.query(studentQuery, params);
          
          if (studentRes.rows.length > 0) {
            const studentSheet = xlsx.utils.json_to_sheet(studentRes.rows);
            xlsx.utils.book_append_sheet(workbook, studentSheet, 'Students');
          } else {
            const studentSheet = xlsx.utils.json_to_sheet([{ Message: 'No Student Data' }]);
            xlsx.utils.book_append_sheet(workbook, studentSheet, 'Students');
          }
        } catch (e) {
          this.logger.warn(`Failed to export Student data: ${e.message}`);
        }
      }

      // Fetch Teacher Data
      if (fetchTeachers) {
        try {
          const teacherRes = await pool.query(`
            SELECT 
              u."firstName" || ' ' || u."lastName" AS "Name",
              u.phone AS "Phone Number",
              u.address AS "Address"
            FROM "Teacher" t
            JOIN "User" u ON t."userId" = u.id
            ORDER BY u."firstName"
          `);
          
          if (teacherRes.rows.length > 0) {
            const teacherSheet = xlsx.utils.json_to_sheet(teacherRes.rows);
            xlsx.utils.book_append_sheet(workbook, teacherSheet, 'Teachers');
          } else {
            const teacherSheet = xlsx.utils.json_to_sheet([{ Message: 'No Teacher Data' }]);
            xlsx.utils.book_append_sheet(workbook, teacherSheet, 'Teachers');
          }
        } catch (e) {
          this.logger.warn(`Failed to export Teacher data: ${e.message}`);
        }
      }

      await pool.end();

      // Generate buffer
      const excelBuffer = xlsx.write(workbook, { type: 'buffer', bookType: 'xlsx' });
      return excelBuffer;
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

    // Create school record
    const isReady = !!dto.databaseUrl && dto.databaseUrl.trim() !== '';
    const school = await this.prisma.school.create({
      data: {
        ...dto,
        databaseName: isReady ? 'provided' : `pending_${dto.schoolCode.toLowerCase()}`,
        databaseUrl: isReady ? dto.databaseUrl! : 'pending',
        deploymentStatus: isReady ? SchoolDeploymentStatus.ACTIVE : SchoolDeploymentStatus.PROVISIONING,
        createdBy: currentUserId,
      },
    });

    if (isReady) {
      // Validate the connection asynchronously or assume it's good since they provided it
      // but for now we skip BullMQ provisioning
      this.logger.log(`Skipping DB provisioning for ${school.schoolCode} as databaseUrl was provided.`);
      
      // Auto-create the subscription since the form sends subscriptionPlanId and other details via another endpoint
      // wait, the DTO for CreateSchoolDto doesn't have subscription fields, the frontend calls /subscriptions separately.
    } else {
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
    }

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
