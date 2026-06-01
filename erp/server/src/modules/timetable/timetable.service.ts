import { Injectable, NotFoundException } from '@nestjs/common';
import { TimetableRepository } from './timetable.repository';

@Injectable()
export class TimetableService {
  constructor(private timetableRepo: TimetableRepository) {}

  async createTimetable(dto: any) {
    const data = {
      ...dto,
      effectiveFrom: new Date(dto.effectiveFrom),
      effectiveTo: dto.effectiveTo ? new Date(dto.effectiveTo) : undefined,
    };
    return this.timetableRepo.createTimetable(data);
  }

  async getClassTimetable(classId: string) {
    const timetable = await this.timetableRepo.getTimetableByClass(classId);
    if (!timetable) throw new NotFoundException('Active timetable not found for this class');
    return timetable;
  }

  async addSlot(timetableId: string, dto: any) {
    return this.timetableRepo.addSlot(timetableId, dto);
  }
}
