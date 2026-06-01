import { Processor, Process } from '@nestjs/bull';
import type { Job } from 'bull';
import { Logger } from '@nestjs/common';
import { PrismaService } from '../../config/prisma/prisma.module';
import { DatabaseProvisionerService } from '../database-provisioner/database-provisioner.service';
import { MailerService } from '../mailer/mailer.service';
import { SchoolDeploymentStatus } from '@prisma/client';

interface ProvisionJobData {
  schoolId: string;
  schoolCode: string;
  schoolName: string;
  schoolEmail: string;
}

@Processor('provisioning')
export class ProvisioningProcessor {
  private readonly logger = new Logger(ProvisioningProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly provisioner: DatabaseProvisionerService,
    private readonly mailer: MailerService,
  ) {}

  @Process('provision-school-db')
  async handleProvisioning(job: Job<ProvisionJobData>) {
    const { schoolId, schoolCode, schoolName, schoolEmail } = job.data;
    this.logger.log(
      `Starting background provisioning for school ${schoolCode}`,
    );

    try {
      // 1. Provision isolated database
      const provisionResult =
        await this.provisioner.provisionSchoolDatabase(schoolCode);

      if (!provisionResult.success) {
        throw new Error(
          `Database provisioning failed: ${provisionResult.error}`,
        );
      }

      // 2. Update school record with new DB connection string
      await this.prisma.school.update({
        where: { id: schoolId },
        data: {
          databaseName: provisionResult.databaseName,
          databaseUrl: provisionResult.databaseUrl,
          deploymentStatus: SchoolDeploymentStatus.ACTIVE,
        },
      });

      // 3. Send welcome/provisioning email asynchronously
      await this.mailer.sendSchoolProvisionedEmail(
        schoolEmail,
        schoolName,
        schoolCode,
      );

      this.logger.log(`Successfully provisioned school ${schoolCode}`);
    } catch (error: any) {
      this.logger.error(
        `Failed to provision school ${schoolCode}: ${error.message}`,
      );

      // Mark school as FAILED
      await this.prisma.school.update({
        where: { id: schoolId },
        data: {
          deploymentStatus: SchoolDeploymentStatus.SUSPENDED,
        },
      });

      throw error; // Let BullMQ handle retries
    }
  }
}
