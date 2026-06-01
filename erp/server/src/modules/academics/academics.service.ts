import { Injectable, ConflictException } from '@nestjs/common';
import { AcademicsRepository } from './academics.repository';

@Injectable()
export class AcademicsService {
  constructor(private academicsRepo: AcademicsRepository) {}

  async createAcademicYear(dto: any) {
    return this.academicsRepo.createAcademicYear(dto);
  }

  async getActiveAcademicYear() {
    return this.academicsRepo.getActiveAcademicYear();
  }

  async createClass(dto: any) {
    return this.academicsRepo.createClass(dto);
  }

  async getAllClasses() {
    return this.academicsRepo.getClasses();
  }

  async createSubject(dto: any) {
    return this.academicsRepo.createSubject(dto);
  }
}
