import { Injectable } from '@nestjs/common';
import { HrRepository } from './hr.repository';
import { EmployeeStatus } from '@prisma/client';

@Injectable()
export class HrService {
  constructor(private hrRepo: HrRepository) {}

  async createTeacher(dto: any) {
    const data = {
      ...dto,
      joiningDate: new Date(dto.joiningDate),
    };
    return this.hrRepo.createEmployee({ ...data, role: 'TEACHER' });
  }

  async createStaff(dto: any) {
    const data = {
      ...dto,
      joiningDate: new Date(dto.joiningDate),
    };
    return this.hrRepo.createEmployee({ ...data, role: dto.role || 'STAFF' });
  }

  async getAllEmployees(params?: any) {
    return this.hrRepo.getAllEmployees(params);
  }

  async getEmployeeById(id: string) {
    return this.hrRepo.getEmployeeById(id);
  }

  async createEmployee(dto: any) {
    return this.hrRepo.createEmployee(dto);
  }

  async updateEmployee(id: string, dto: any) {
    return this.hrRepo.updateEmployee(id, dto);
  }

  async updateStatus(type: 'teacher' | 'staff', id: string, status: EmployeeStatus) {
    return this.hrRepo.toggleStatus(id, status === 'ACTIVE', status);
  }

  async toggleStatus(id: string, isActive: boolean, status?: string) {
    return this.hrRepo.toggleStatus(id, isActive, status);
  }

  async getMyLeaveBalances(employeeId: string, academicYearId?: string) {
    return this.hrRepo.getMyLeaveBalances(employeeId, academicYearId);
  }

  async requestLeave(employeeId: string, dto: any) {
    return this.hrRepo.requestLeave(employeeId, dto);
  }

  async initializeLeaves(employeeId: string, academicYearId: string) {
    return this.hrRepo.initializeLeaves(employeeId, academicYearId);
  }

  async processLeave(id: string, status: string, remarks?: string, reviewerId?: string) {
    return this.hrRepo.processLeave(id, status, remarks, reviewerId);
  }

  async createReview(dto: any, reviewerId: string) {
    return this.hrRepo.createReview(dto, reviewerId);
  }

  async getEmployeeReviews(employeeId: string) {
    return this.hrRepo.getEmployeeReviews(employeeId);
  }

  async acknowledgeReview(id: string) {
    return this.hrRepo.acknowledgeReview(id);
  }
}
