import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  UseInterceptors,
} from '@nestjs/common';
import { SubscriptionsService } from './subscriptions.service';
import {
  CreateSubscriptionDto,
  UpdateSubscriptionDto,
} from './dto/subscriptions.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { AdminRole } from '@prisma/client';
import {
  AuditLog,
  AuditLogInterceptor,
} from '../../common/interceptors/audit-log.interceptor';

@Controller('subscriptions')
@UseInterceptors(AuditLogInterceptor)
export class SubscriptionsController {
  constructor(private readonly subscriptionsService: SubscriptionsService) {}

  @Post()
  @Roles(AdminRole.SUPER_ADMIN)
  @AuditLog('CREATE', 'Subscription')
  create(@Body() createSubscriptionDto: CreateSubscriptionDto) {
    return this.subscriptionsService.create(createSubscriptionDto);
  }

  @Get()
  findAll() {
    return this.subscriptionsService.findAll();
  }

  @Get('plans')
  getPlans() {
    return this.subscriptionsService.getPlans();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.subscriptionsService.findOne(id);
  }

  @Patch(':id')
  @Roles(AdminRole.SUPER_ADMIN)
  @AuditLog('UPDATE', 'Subscription')
  update(
    @Param('id') id: string,
    @Body() updateSubscriptionDto: UpdateSubscriptionDto,
  ) {
    return this.subscriptionsService.update(id, updateSubscriptionDto);
  }

  @Patch(':id/cancel')
  @Roles(AdminRole.SUPER_ADMIN)
  @AuditLog('CANCEL', 'Subscription')
  cancel(@Param('id') id: string) {
    return this.subscriptionsService.cancel(id);
  }

  @Patch(':id/renew')
  @Roles(AdminRole.SUPER_ADMIN)
  @AuditLog('RENEW', 'Subscription')
  renew(@Param('id') id: string, @Body('endDate') endDate: string) {
    return this.subscriptionsService.renew(id, endDate);
  }
}
