import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class LegacyApiRedirectMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    if (
      req.originalUrl.startsWith('/api/') &&
      !req.originalUrl.startsWith('/api/v1/')
    ) {
      const newUrl = req.originalUrl.replace('/api/', '/api/v1/');
      return res.redirect(308, newUrl);
    }
    next();
  }
}
