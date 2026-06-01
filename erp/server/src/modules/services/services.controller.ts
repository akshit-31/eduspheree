import { Controller, Get, Post } from '@nestjs/common';
import { ServicesService } from './services.service';

@Controller('services')
export class ServicesController {
  constructor(private readonly servicesService: ServicesService) {}

  @Get()
  getServices() {
    return { success: true, data: [] };
  }

  @Post()
  createService() {
    return { success: true, data: {} };
  }
}
