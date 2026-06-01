import { Injectable, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { RedisService } from '../../config/redis/redis.service';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly redisService: RedisService) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // First let passport validate the JWT token structure and signature
    const isValid = await super.canActivate(context);
    if (!isValid) {
      throw new UnauthorizedException('Invalid or expired token');
    }

    // Now check if the token exists in Redis (i.e. not logged out or revoked)
    const request = context.switchToHttp().getRequest();
    const token = this.extractTokenFromHeaderOrCookie(request);

    if (token) {
      // If Redis is not connected, getClient() will be null, so we shouldn't fail the request.
      const hasRedis = this.redisService.getClient() !== null;
      if (hasRedis) {
        const session = await this.redisService.get(`auth:token:${token}`);
        if (!session) {
          throw new UnauthorizedException('Session expired or revoked');
        }
      }
    }

    return true;
  }

  private extractTokenFromHeaderOrCookie(request: any): string | null {
    if (request.cookies && request.cookies.token) {
      return request.cookies.token;
    }
    if (request.headers.authorization && request.headers.authorization.split(' ')[0] === 'Bearer') {
      return request.headers.authorization.split(' ')[1];
    }
    return null;
  }
}
