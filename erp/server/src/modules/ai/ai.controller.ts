import { Controller, Post, Body, UseGuards } from '@nestjs/common';
import { AiService } from './ai.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

@Controller('ai')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('generate')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.PRINCIPAL)
  async generateContent(@Body('prompt') prompt: string) {
    return {
      success: true,
      data: await this.aiService.generateText(prompt),
    };
  }

  @Post('chat')
  async chat() {
    return { success: true, response: 'Chat response placeholder' };
  }

  @Post('init')
  async init() {
    return { success: true, data: {} };
  }

  @Post('generate-smart-assignment')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async generateSmartAssignment() {
    return { success: true, data: {} };
  }
}
