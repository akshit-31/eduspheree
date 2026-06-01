import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface SubscriptionStatus {
  active: boolean;
  daysRemaining: number;
  status: string;
  expiresAt?: string;
  message: string;
}

@Injectable()
export class SubscriptionService {
  private readonly logger = new Logger(SubscriptionService.name);
  private cachedStatus: SubscriptionStatus | null = null;
  private lastCheckTime: number = 0;
  private readonly CACHE_TTL_MS = 1000 * 60 * 60; // 1 hour

  constructor(private readonly configService: ConfigService) {}

  async checkSubscription(): Promise<SubscriptionStatus> {
    const now = Date.now();
    
    // Return cached status if valid
    if (this.cachedStatus && (now - this.lastCheckTime < this.CACHE_TTL_MS)) {
      return this.cachedStatus;
    }

    const adminApiUrl = this.configService.get<string>('ADMIN_API_URL');
    const databaseUrl = this.configService.get<string>('DATABASE_URL');

    if (!adminApiUrl || !databaseUrl) {
      this.logger.warn('ADMIN_API_URL or DATABASE_URL is missing. Assuming subscription is active for fallback.');
      return this.fallbackStatus();
    }

    try {
      const response = await fetch(`${adminApiUrl}/subscription-check?databaseUrl=${encodeURIComponent(databaseUrl)}`);
      
      if (!response.ok) {
        throw new Error(`Admin API returned status ${response.status}`);
      }
      
      const data = await response.json();
      this.cachedStatus = data;
      this.lastCheckTime = now;
      return data;
    } catch (error) {
      this.logger.error(`Failed to check subscription status: ${error.message}`);
      
      // If we have a cached status, keep using it even if expired, 
      // or return fallback if we never successfully checked.
      if (this.cachedStatus) {
        return this.cachedStatus;
      }
      
      return this.fallbackStatus();
    }
  }

  private fallbackStatus(): SubscriptionStatus {
    return {
      active: true,
      daysRemaining: 999,
      status: 'UNKNOWN',
      message: 'Could not verify subscription status. Assuming active.',
    };
  }
}
