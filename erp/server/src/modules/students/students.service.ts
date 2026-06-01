import { Injectable, NotFoundException } from '@nestjs/common';
import { StudentsRepository } from './students.repository';

@Injectable()
export class StudentsService {
  constructor(private studentsRepo: StudentsRepository) {}

  async createStudent(dto: any) {
    return this.studentsRepo.createStudent(dto);
  }

  async getStudentById(id: string) {
    const student = await this.studentsRepo.findById(id);
    if (!student) throw new NotFoundException('Student not found');
    return student;
  }

  async getAllStudents(filters?: any, search?: string, page?: number, limit?: number) {
    return this.studentsRepo.findAndCount(filters, search, page, limit);
  }

  async updateStudent(id: string, dto: any) {
    const existing = await this.studentsRepo.findById(id);
    if (!existing) throw new NotFoundException('Student not found');
    return this.studentsRepo.updateStudent(id, dto);
  }

  async getMe(userId: string) {
    return this.studentsRepo.findAll({ userId });
  }

  async registerStudent(dto: any) {
    // Basic registration logic
    return this.studentsRepo.createStudent(dto);
  }

  async getDocuments(studentId: string) {
    return []; // In a real app, query Document table
  }
}
