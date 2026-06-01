import { Injectable, NotFoundException } from '@nestjs/common';
import { FeesRepository } from './fees.repository';
import { AdjustmentStatus } from '@prisma/client';

@Injectable()
export class FeesService {
  constructor(private feesRepo: FeesRepository) {}

  async createFeeStructure(dto: any) {
    return this.feesRepo.createFeeStructure(dto);
  }

  async getStructures(filters?: any) {
    return this.feesRepo.getStructures(filters);
  }

  async getStructureById(id: string) {
    const structure = await this.feesRepo.getStructureById(id);
    if (!structure) throw new NotFoundException('Fee structure not found');
    return structure;
  }

  async updateStructure(id: string, dto: any) {
    return this.feesRepo.updateStructure(id, dto);
  }

  async deleteStructure(id: string) {
    return this.feesRepo.deleteStructure(id);
  }

  async getPayments(filters?: any) {
    return this.feesRepo.getPayments(filters);
  }

  async recordPayment(dto: any) {
    return this.feesRepo.recordPayment(dto);
  }

  async getStudentLedger(studentId: string, academicYearId?: string) {
    const ledger = await this.feesRepo.getStudentLedger(studentId, academicYearId);
    return ledger;
  }

  async getFeeStudents(filters?: any) {
    return this.feesRepo.getFeeStudents(filters);
  }

  async getAdjustments() {
    return this.feesRepo.getAdjustments();
  }

  async requestAdjustment(dto: any) {
    return this.feesRepo.requestAdjustment(dto);
  }

  async approveAdjustment(id: string, status: string, remarks?: string, approvedBy?: string) {
    return this.feesRepo.approveAdjustment(id, status as AdjustmentStatus, remarks, approvedBy);
  }

  async processRefund(dto: any) {
    return this.feesRepo.processRefund(dto);
  }

  async getStats() {
    return this.feesRepo.getStats();
  }

  async getStudentStatus(studentId: string, queryParams: any = {}, userId?: string) {
    let actualStudentId = studentId;
    if (studentId === 'me' && userId) {
      const student = await this.feesRepo.getStudentByUserId(userId);
      if (!student) throw new NotFoundException('Student profile not found');
      actualStudentId = student.id;
    }
    const ledger = await this.feesRepo.getStudentLedger(actualStudentId, queryParams.academicYearId);
    if (!ledger) {
      return {
        hasLedger: false,
        payable: 0,
        paid: 0,
        pending: 0,
        status: 'UNASSIGNED',
        ledger: null,
      };
    }
    return {
      hasLedger: true,
      payable: ledger.totalPayable,
      paid: ledger.totalPaid,
      pending: ledger.totalPending,
      status: ledger.status,
      ledger,
    };
  }

  async getClassWiseReport(queryParams: any = {}) {
    // Generate class-wise fee collections report
    const structures = await this.feesRepo.getStructures(queryParams);
    const ledgers = await this.feesRepo.getFeeStudents(queryParams);

    const breakdown = structures.map(s => {
      const classLedgers = ledgers.filter(l => l.class === s.class?.name);
      const payable = classLedgers.reduce((acc, curr) => acc + curr.payable, 0);
      const paid = classLedgers.reduce((acc, curr) => acc + curr.paid, 0);
      const pending = classLedgers.reduce((acc, curr) => acc + curr.pending, 0);

      return {
        classId: s.classId,
        className: s.class?.name || 'Unknown',
        payable,
        paid,
        pending,
        collectionRate: payable > 0 ? Math.round((paid / payable) * 100) : 0,
      };
    });

    return {
      breakdown,
      totals: {
        payable: breakdown.reduce((acc, curr) => acc + curr.payable, 0),
        paid: breakdown.reduce((acc, curr) => acc + curr.paid, 0),
        pending: breakdown.reduce((acc, curr) => acc + curr.pending, 0),
      },
    };
  }
}
