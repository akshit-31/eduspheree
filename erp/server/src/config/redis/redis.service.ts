import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private client: Redis | null = null;
  private readonly logger = new Logger(RedisService.name);
  private isConnected = false;

  constructor(private configService: ConfigService) {}

  onModuleInit() {
    const redisUrl = this.configService.get<string>('redis.url');
    if (!redisUrl) {
      this.logger.warn('REDIS_URL not provided. Running in fail-open (cacheless) mode.');
      return;
    }

    try {
      this.client = new Redis(redisUrl, {
        retryStrategy: (times) => {
          if (times > 3) {
            this.logger.error('Redis retry strategy exhausted. Disabling Redis.');
            return null; // Stop retrying
          }
          const delay = Math.min(times * 50, 2000);
          return delay;
        },
        maxRetriesPerRequest: 1,
        enableReadyCheck: true,
      });

      this.client.on('connect', () => {
        this.isConnected = true;
        this.logger.log('Successfully connected to Redis');
      });

      this.client.on('error', (err) => {
        this.isConnected = false;
        this.logger.error(`Redis Error: ${err.message}`);
      });

      this.client.on('end', () => {
        this.isConnected = false;
        this.logger.warn('Redis connection closed.');
      });
    } catch (error) {
      this.logger.error('Failed to initialize Redis client', error);
      this.isConnected = false;
    }
  }

  onModuleDestroy() {
    if (this.client) {
      this.client.disconnect();
    }
  }

  /**
   * Fail-safe GET operation
   */
  async get(key: string): Promise<string | null> {
    if (!this.client || !this.isConnected) return null;
    try {
      return await this.client.get(key);
    } catch (err) {
      this.logger.error(`Redis GET Error for key ${key}: ${err.message}`);
      return null;
    }
  }

  /**
   * Fail-safe SET operation
   */
  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (!this.client || !this.isConnected) return;
    try {
      if (ttlSeconds) {
        await this.client.set(key, value, 'EX', ttlSeconds);
      } else {
        await this.client.set(key, value);
      }
    } catch (err) {
      this.logger.error(`Redis SET Error for key ${key}: ${err.message}`);
    }
  }

  /**
   * Fail-safe DELETE operation
   */
  async del(key: string): Promise<void> {
    if (!this.client || !this.isConnected) return;
    try {
      await this.client.del(key);
    } catch (err) {
      this.logger.error(`Redis DEL Error for key ${key}: ${err.message}`);
    }
  }

  /**
   * Get raw client for advanced operations (e.g., BullMQ)
   */
  getClient(): Redis | null {
    return this.client;
  }
}
