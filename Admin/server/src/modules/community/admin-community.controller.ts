import { Controller, Get, Delete, Patch, Query, Param, UseGuards, BadRequestException } from '@nestjs/common';
import { AdminCommunityService } from './admin-community.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
// Assuming JwtAuthGuard and RolesGuard exist

@Controller('admin/community')
export class AdminCommunityController {
  constructor(private readonly communityService: AdminCommunityService) {}

  @Get('stats')
  async getGlobalStats() {
    return { success: true, data: await this.communityService.getGlobalStats() };
  }

  @Get('posts')
  async getPosts(@Query('schoolId') schoolId: string) {
    if (!schoolId) throw new BadRequestException('schoolId query parameter is required');
    return { success: true, data: await this.communityService.getPosts(schoolId) };
  }

  @Delete('posts/:id')
  async deletePost(@Param('id') id: string, @Query('schoolId') schoolId: string) {
    if (!schoolId) throw new BadRequestException('schoolId query parameter is required');
    await this.communityService.deletePost(schoolId, id);
    return { success: true, message: 'Post deleted' };
  }

  @Patch('posts/:id/pin')
  async pinPost(@Param('id') id: string, @Query('schoolId') schoolId: string, @Query('pin') pin: string) {
    if (!schoolId) throw new BadRequestException('schoolId query parameter is required');
    const isPinned = pin === 'true';
    const result = await this.communityService.pinPost(schoolId, id, isPinned);
    return { success: true, data: result[0] };
  }
}
