import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../../config/prisma/prisma.module';
import { Pool } from 'pg';

@Injectable()
export class TenantProxyService {
  private readonly logger = new Logger(TenantProxyService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Helper to execute a query on a specific school's database.
   */
  private async querySchoolDB(schoolId: string, query: string, params: any[] = []) {
    const school = await this.prisma.school.findUnique({
      where: { id: schoolId },
    });

    if (!school) {
      throw new NotFoundException('School not found');
    }

    if (!school.databaseUrl || school.databaseUrl === 'pending') {
      throw new NotFoundException('School database not provisioned yet');
    }

    const pool = new Pool({
      connectionString: school.databaseUrl,
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : undefined,
    });

    try {
      const result = await pool.query(query, params);
      return result.rows;
    } catch (error) {
      this.logger.error(`Error querying school DB ${schoolId}: ${error.message}`, error.stack);
      throw error;
    } finally {
      await pool.end();
    }
  }

  async getStudents(schoolId: string) {
    const query = `
      SELECT s.id, s."admissionNumber", u."firstName", u."lastName", u.email, 
             c.name as "className", sec.name as "sectionName", s.status
      FROM "Student" s
      JOIN "User" u ON s."userId" = u.id
      LEFT JOIN "Class" c ON s."currentClassId" = c.id
      LEFT JOIN "Section" sec ON s."sectionId" = sec.id
      ORDER BY u."firstName"
    `;
    return this.querySchoolDB(schoolId, query);
  }

  async getTeachers(schoolId: string) {
    const query = `
      SELECT t.id, t."employeeId", u."firstName", u."lastName", u.email, 
             t.qualification, t.status
      FROM "Teacher" t
      JOIN "User" u ON t."userId" = u.id
      ORDER BY u."firstName"
    `;
    return this.querySchoolDB(schoolId, query);
  }

  async getClasses(schoolId: string) {
    const query = `
      SELECT c.id, c.name, c."numericValue",
             (SELECT COUNT(*) FROM "Section" sec WHERE sec."classId" = c.id) as "sectionCount",
             (SELECT COUNT(*) FROM "Student" s WHERE s."currentClassId" = c.id) as "studentCount"
      FROM "Class" c
      ORDER BY c."numericValue"
    `;
    return this.querySchoolDB(schoolId, query);
  }

  async getFees(schoolId: string) {
    const query = `
      SELECT 
        COALESCE(SUM("totalAmount"), 0) as "totalAmount",
        COALESCE(SUM(CASE WHEN status = 'COMPLETED' THEN "totalAmount" ELSE 0 END), 0) as "paidAmount",
        COALESCE(SUM(CASE WHEN status = 'PENDING' THEN "totalAmount" ELSE 0 END), 0) as "pendingAmount"
      FROM "FeePayment"
    `;
    const rows = await this.querySchoolDB(schoolId, query);
    return rows[0] || { totalAmount: 0, paidAmount: 0, pendingAmount: 0 };
  }

  async getAttendance(schoolId: string) {
    const query = `
      SELECT status, COUNT(*)::int as count
      FROM "AttendanceRecord"
      WHERE date = CURRENT_DATE
      GROUP BY status
    `;
    return this.querySchoolDB(schoolId, query);
  }
}
