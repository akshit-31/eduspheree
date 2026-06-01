import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { ScannersRepository } from './scanners.repository';
import { getDistanceInMeters } from '../../common/utils/geoUtils';

@Injectable()
export class ScannersService {
  constructor(private scannersRepo: ScannersRepository) {}

  async createScanner(dto: any) {
    return this.scannersRepo.createScanner(dto);
  }

  async getAllScanners() {
    return this.scannersRepo.getAllScanners();
  }

  async validateScanLocation(scannerId: string, clientLat: number, clientLon: number) {
    const scanner = await this.scannersRepo.findById(scannerId);
    if (!scanner) {
      throw new NotFoundException('Scanner not found or inactive');
    }
    
    // Geofence check if scanner requires location matching
    if (scanner.latitude && scanner.longitude && scanner.geofenceRadius) {
      const distance = getDistanceInMeters(clientLat, clientLon, scanner.latitude, scanner.longitude);
      if (distance > scanner.geofenceRadius) {
         throw new BadRequestException('Scan out of allowed geofence area');
      }
    }
    
    return scanner;
  }
}
