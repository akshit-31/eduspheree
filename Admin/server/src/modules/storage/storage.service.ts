import {
  Injectable,
  Logger,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import { randomBytes } from 'crypto';

export interface UploadResult {
  url: string;
  key: string;
  bucket?: string;
  provider: 'local' | 's3' | 'gcs' | 'spaces';
}

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly storageType: string;
  private readonly uploadDir: string;
  private readonly maxFileSizeMb: number;

  constructor(private readonly config: ConfigService) {
    this.storageType = config.get<string>('storage.type') ?? 'local';
    this.uploadDir = config.get<string>('storage.uploadDir') ?? './uploads';
    this.maxFileSizeMb = config.get<number>('storage.maxFileSizeMb') ?? 10;

    // Ensure local upload directory exists
    if (this.storageType === 'local') {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
  }

  /**
   * Upload a file buffer to the configured storage provider.
   */
  async upload(
    fileBuffer: Buffer,
    originalName: string,
    mimeType: string,
    folder = 'general',
  ): Promise<UploadResult> {
    const ext = path.extname(originalName);
    const safeKey = `${folder}/${randomBytes(16).toString('hex')}${ext}`;

    switch (this.storageType) {
      case 's3':
        return this.uploadToS3(fileBuffer, safeKey, mimeType);
      case 'local':
      default:
        return this.uploadToLocal(fileBuffer, safeKey);
    }
  }

  /**
   * Delete a file by its storage key.
   */
  async delete(key: string): Promise<void> {
    switch (this.storageType) {
      case 's3':
        await this.deleteFromS3(key);
        break;
      case 'local':
      default:
        this.deleteFromLocal(key);
    }
  }

  // ── Local Storage ─────────────────────────────────────────────────────────

  private async uploadToLocal(
    buffer: Buffer,
    key: string,
  ): Promise<UploadResult> {
    const fullPath = path.join(this.uploadDir, key);
    const dir = path.dirname(fullPath);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(fullPath, buffer);

    this.logger.log(`File saved locally: ${fullPath}`);

    return {
      url: `/uploads/${key}`,
      key,
      provider: 'local',
    };
  }

  private deleteFromLocal(key: string): void {
    const fullPath = path.join(this.uploadDir, key);
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
      this.logger.log(`Deleted local file: ${fullPath}`);
    }
  }

  // ── AWS S3 ────────────────────────────────────────────────────────────────

  private async uploadToS3(
    buffer: Buffer,
    key: string,
    mimeType: string,
  ): Promise<UploadResult> {
    // Dynamic import to avoid requiring AWS SDK when not needed
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');

    const bucket = this.config.get<string>('storage.aws.bucket') ?? '';
    const region = this.config.get<string>('storage.aws.region') ?? 'us-east-1';

    const client = new S3Client({
      region,
      credentials: {
        accessKeyId: this.config.get<string>('storage.aws.accessKeyId') ?? '',
        secretAccessKey:
          this.config.get<string>('storage.aws.secretAccessKey') ?? '',
      },
    });

    try {
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: buffer,
          ContentType: mimeType,
        }),
      );

      return {
        url: `https://${bucket}.s3.${region}.amazonaws.com/${key}`,
        key,
        bucket,
        provider: 's3',
      };
    } catch (err) {
      this.logger.error('S3 upload failed', err);
      throw new InternalServerErrorException('File upload failed');
    }
  }

  private async deleteFromS3(key: string): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { S3Client, DeleteObjectCommand } = require('@aws-sdk/client-s3');
    const bucket = this.config.get<string>('storage.aws.bucket') ?? '';
    const region = this.config.get<string>('storage.aws.region') ?? 'us-east-1';

    const client = new S3Client({
      region,
      credentials: {
        accessKeyId: this.config.get<string>('storage.aws.accessKeyId') ?? '',
        secretAccessKey:
          this.config.get<string>('storage.aws.secretAccessKey') ?? '',
      },
    });

    try {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
      this.logger.log(`Deleted S3 object: ${key}`);
    } catch (err) {
      this.logger.error('S3 delete failed', err);
    }
  }

  // ── Validation Helper ─────────────────────────────────────────────────────

  validateMimeType(mimeType: string, allowed: string[]): boolean {
    return allowed.includes(mimeType);
  }

  get maxFileSizeBytes(): number {
    return this.maxFileSizeMb * 1024 * 1024;
  }
}
