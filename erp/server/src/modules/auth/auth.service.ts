import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { UserRepository } from '../users/user.repository';
import { RedisService } from '../../config/redis/redis.service';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private userRepository: UserRepository,
    private jwtService: JwtService,
    private configService: ConfigService,
    private redisService: RedisService,
  ) {}

  async login(loginDto: LoginDto, ipAddress: string, userAgent: string) {
    const user = await this.userRepository.findByEmail(loginDto.email);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Account is disabled');
    }

    const isPasswordValid = await bcrypt.compare(loginDto.password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const payload = {
      id: user.id,
      email: user.email,
      role: user.role,
    };

    const token = this.jwtService.sign(payload);
    
    // Cache session in Redis (matches express logic)
    const sessionData = {
      userId: user.id,
      email: user.email,
      role: user.role,
      loginTime: new Date().toISOString(),
      ipAddress,
      userAgent,
    };

    // Calculate TTL from string like '1d' or '24h' (Fallback to 24 hours in seconds)
    const ttlSeconds = 24 * 60 * 60; 
    await this.redisService.set(`auth:token:${token}`, JSON.stringify(sessionData), ttlSeconds);

    // Update last login
    await this.userRepository.updateLastLogin(user.id);

    this.logger.log(`User ${user.email} logged in successfully.`);

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        avatar: user.avatar,
      },
      token,
    };
  }

  async logout(token: string) {
    if (token) {
      await this.redisService.del(`auth:token:${token}`);
    }
    return { success: true, message: 'Logged out successfully' };
  }
}
