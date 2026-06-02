import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import { PrismaService } from '../../config/prisma/prisma.module';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class GlobalNotificationsService {
  private readonly logger = new Logger(GlobalNotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async broadcastNotification(data: {
    title: string;
    message: string;
    targetType: string;
    targetRole?: string;
    schoolId?: string;
  }, adminUserId: string) {
    const { title, message, targetType, targetRole, schoolId } = data;

    // Save broadcast record
    const broadcast = await this.prisma.globalBroadcast.create({
      data: {
        title,
        message,
        targetType,
        targetRole,
        schoolId,
        sentBy: adminUserId,
        status: 'PENDING',
      },
    });

    // We only have one ERP instance running on port 4000 right now for all schools.
    // In production, we'd loop through school instances or use a single multi-tenant backend.
    const erpApiUrl = this.config.get<string>('ERP_INTERNAL_API_URL') || 'http://localhost:4000/api/v1';
    const apiKey = this.config.get<string>('ERP_INTERNAL_API_KEY') || 'edusphere-admin-internal-k3y-2026';

    try {
      const response = await fetch(`${erpApiUrl}/notifications/broadcast`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
        },
        body: JSON.stringify({
          title,
          message,
          targetType,
          targetRole,
          schoolId,
        }),
      });

      if (!response.ok) {
        throw new Error(`ERP API error: ${response.statusText}`);
      }

      const result = await response.json();

      await this.prisma.globalBroadcast.update({
        where: { id: broadcast.id },
        data: {
          status: 'SENT',
          recipientCount: result.data?.sent || 0,
        },
      });

      return { success: true, broadcastId: broadcast.id, recipients: result.data?.sent || 0 };
    } catch (err) {
      this.logger.error(`Broadcast failed: ${err.message}`);
      
      await this.prisma.globalBroadcast.update({
        where: { id: broadcast.id },
        data: { status: 'FAILED' },
      });

      throw new HttpException('Failed to dispatch broadcast to ERP', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  async getBroadcasts() {
    return this.prisma.globalBroadcast.findMany({
      orderBy: { sentAt: 'desc' },
      take: 50,
    });
  }
}
