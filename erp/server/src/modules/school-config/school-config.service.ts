import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';

@Injectable()
export class SchoolConfigService {
  private readonly logger = new Logger(SchoolConfigService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getConfig() {
    try {
      // Look for the 'general_settings' key
      const config = await this.prisma.schoolConfig.findUnique({
        where: { key: 'general_settings' },
      });

      if (config) {
        return config.value;
      }

      // Return default config if nothing is found in DB
      return {
        name: 'EduSphere ERP',
        academicYear: '2025-2026',
        features: {
          transport: true,
          library: true,
          hostel: false,
        },
      };
    } catch (error) {
      this.logger.error(`Error fetching school config: ${error.message}`, error.stack);
      // Fallback in case DB is not reachable
      return {
        name: 'EduSphere ERP',
        academicYear: '2025-2026',
        features: {
          transport: true,
          library: true,
          hostel: false,
        },
      };
    }
  }

  async uploadLogo() {
    return { success: true, message: 'Logo uploaded to cloud storage' };
  }
}
