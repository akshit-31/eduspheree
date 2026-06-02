import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { CommunityService } from './community.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import {
  CreatePostDto,
  UpdatePostDto,
  CreateCommentDto,
  ReactToPostDto,
  VotePollDto,
  GetPostsQueryDto,
} from './dto/community.dto';

@Controller('community')
@UseGuards(JwtAuthGuard, ThrottlerGuard)
export class CommunityController {
  constructor(private readonly communityService: CommunityService) {}

  // ─── Posts ─────────────────────────────────────────────────────────────────

  /** GET /api/v1/community/posts — paginated feed */
  @Get('posts')
  async getPosts(@Query() query: GetPostsQueryDto, @CurrentUser() user: any) {
    return this.communityService.getPosts(query, user);
  }

  /** GET /api/v1/community/stats */
  @Get('stats')
  async getStats() {
    return this.communityService.getStats();
  }

  /** POST /api/v1/community/posts — create post */
  @Post('posts')
  @Throttle({ default: { limit: 10, ttl: 3600000 } }) // 10 posts per hour
  async createPost(@Body() dto: CreatePostDto, @CurrentUser() user: any) {
    return this.communityService.createPost(dto, user);
  }

  /** GET /api/v1/community/posts/:id */
  @Get('posts/:id')
  async getPost(@Param('id') id: string, @CurrentUser() user: any) {
    return this.communityService.getPostById(id, user);
  }

  /** PATCH /api/v1/community/posts/:id */
  @Patch('posts/:id')
  async updatePost(
    @Param('id') id: string,
    @Body() dto: UpdatePostDto,
    @CurrentUser() user: any,
  ) {
    return this.communityService.updatePost(id, dto, user);
  }

  /** DELETE /api/v1/community/posts/:id */
  @Delete('posts/:id')
  async deletePost(@Param('id') id: string, @CurrentUser() user: any) {
    return this.communityService.deletePost(id, user);
  }

  /** PATCH /api/v1/community/posts/:id/pin — ADMIN only */
  @Patch('posts/:id/pin')
  async pinPost(@Param('id') id: string, @CurrentUser() user: any) {
    return this.communityService.pinPost(id, user);
  }

  // ─── Comments ──────────────────────────────────────────────────────────────

  /** POST /api/v1/community/posts/:id/comments */
  @Post('posts/:id/comments')
  async addComment(
    @Param('id') postId: string,
    @Body() dto: CreateCommentDto,
    @CurrentUser() user: any,
  ) {
    return this.communityService.addComment(postId, dto, user);
  }

  /** DELETE /api/v1/community/comments/:id */
  @Delete('comments/:id')
  async deleteComment(@Param('id') id: string, @CurrentUser() user: any) {
    return this.communityService.deleteComment(id, user);
  }

  // ─── Reactions ─────────────────────────────────────────────────────────────

  /** POST /api/v1/community/posts/:id/react */
  @Post('posts/:id/react')
  async reactToPost(
    @Param('id') postId: string,
    @Body() dto: ReactToPostDto,
    @CurrentUser() user: any,
  ) {
    return this.communityService.toggleReaction(postId, dto.type, user);
  }

  // ─── Polls ─────────────────────────────────────────────────────────────────

  /** POST /api/v1/community/polls/:id/vote */
  @Post('polls/:id/vote')
  async votePoll(
    @Param('id') pollId: string,
    @Body() dto: VotePollDto,
    @CurrentUser() user: any,
  ) {
    return this.communityService.votePoll(pollId, dto.option, user);
  }
}
