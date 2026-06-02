import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../../config/database/prisma.service';
import { EventsGateway } from '../socket/events.gateway';
import { NotificationsService } from '../notifications/notifications.service';
import {
  CreatePostDto,
  UpdatePostDto,
  CreateCommentDto,
  GetPostsQueryDto,
} from './dto/community.dto';
import { CommunityAudience, CommunityPostType } from '@prisma/client';

// Roles allowed to see each audience type
const AUDIENCE_ROLES: Record<CommunityAudience, string[]> = {
  ALL: ['SUPER_ADMIN', 'ADMIN', 'TEACHER', 'STUDENT', 'PARENT', 'LIBRARIAN', 'ACCOUNTANT', 'HR_MANAGER', 'ADMISSION_MANAGER', 'NOTIFICATION_MANAGER'],
  TEACHERS: ['SUPER_ADMIN', 'ADMIN', 'TEACHER'],
  STUDENTS: ['SUPER_ADMIN', 'ADMIN', 'TEACHER', 'STUDENT'],
  PARENTS: ['SUPER_ADMIN', 'ADMIN', 'PARENT'],
  CLASS_SPECIFIC: ['SUPER_ADMIN', 'ADMIN', 'TEACHER', 'STUDENT'],
};

@Injectable()
export class CommunityService {
  private readonly logger = new Logger(CommunityService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventsGateway: EventsGateway,
    private readonly notificationsService: NotificationsService,
  ) {}

  // ─── RBAC Helpers ──────────────────────────────────────────────────────────

  private getUserRoles(user: any): string[] {
    const roles: string[] = user.roles?.length ? user.roles : [];
    if (user.role && !roles.includes(user.role)) roles.push(user.role);
    return roles;
  }

  private canViewAudience(user: any, audience: CommunityAudience): boolean {
    const userRoles = this.getUserRoles(user);
    const allowed = AUDIENCE_ROLES[audience] || [];
    return userRoles.some((r) => allowed.includes(r));
  }

  private isAdminOrSuperAdmin(user: any): boolean {
    const roles = this.getUserRoles(user);
    return roles.includes('ADMIN') || roles.includes('SUPER_ADMIN');
  }

  private canCreateForAudience(user: any, audience: CommunityAudience): boolean {
    const roles = this.getUserRoles(user);
    if (this.isAdminOrSuperAdmin(user)) return true;
    // Teachers can post to ALL, STUDENTS, CLASS_SPECIFIC
    if (roles.includes('TEACHER') && ['ALL', 'STUDENTS', 'CLASS_SPECIFIC', 'TEACHERS'].includes(audience)) return true;
    // Students can only post to ALL and STUDENTS
    if (roles.includes('STUDENT') && ['ALL', 'STUDENTS'].includes(audience)) return true;
    // Parents can post to ALL and PARENTS
    if (roles.includes('PARENT') && ['ALL', 'PARENTS'].includes(audience)) return true;
    return false;
  }

  // ─── Posts ─────────────────────────────────────────────────────────────────

  async getPosts(query: GetPostsQueryDto, user: any) {
    const limit = Math.min(parseInt(query.limit || '20', 10), 50);

    // Build audience filter — only return posts the user can see
    const userRoles = this.getUserRoles(user);
    const allowedAudiences: CommunityAudience[] = (
      Object.keys(AUDIENCE_ROLES) as CommunityAudience[]
    ).filter((aud) => AUDIENCE_ROLES[aud].some((r) => userRoles.includes(r)));

    const where: any = {
      isDeleted: false,
      isApproved: true,
      audience: query.audience
        ? { in: allowedAudiences.filter((a) => a === query.audience) }
        : { in: allowedAudiences },
    };

    if (query.postType) where.postType = query.postType;
    if (query.classId) where.classId = query.classId;
    if (query.cursor) where.createdAt = { lt: new Date(query.cursor) };

    const posts = await this.prisma.communityPost.findMany({
      where,
      take: limit,
      orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
      include: {
        reactions: { select: { userId: true, type: true } },
        poll: { include: { votes: { select: { userId: true, option: true } } } },
        _count: { select: { comments: { where: { isDeleted: false } } } },
      },
    });

    // Attach author info from User table
    const authorIds = [...new Set(posts.map((p) => p.authorId))];
    const authors = await this.prisma.user.findMany({
      where: { id: { in: authorIds } },
      select: { id: true, firstName: true, lastName: true, avatar: true, role: true },
    });
    const authorMap = Object.fromEntries(authors.map((a) => [a.id, a]));

    const enriched = posts.map((post) => ({
      ...post,
      author: authorMap[post.authorId] || null,
      commentCount: post._count.comments,
      reactionSummary: this.summarizeReactions(post.reactions, user.userId || user.id),
      pollSummary: post.poll ? this.summarizePoll(post.poll, user.userId || user.id) : null,
    }));

    const nextCursor = posts.length === limit ? posts[posts.length - 1].createdAt.toISOString() : null;

    return { posts: enriched, nextCursor, hasMore: !!nextCursor };
  }

  async getPostById(id: string, user: any) {
    const post = await this.prisma.communityPost.findFirst({
      where: { id, isDeleted: false },
      include: {
        reactions: { select: { userId: true, type: true } },
        poll: { include: { votes: { select: { userId: true, option: true } } } },
        comments: {
          where: { isDeleted: false, parentId: null },
          orderBy: { createdAt: 'asc' },
          include: {
            replies: {
              where: { isDeleted: false },
              orderBy: { createdAt: 'asc' },
            },
          },
        },
      },
    });

    if (!post) throw new NotFoundException('Post not found');
    if (!this.canViewAudience(user, post.audience)) throw new ForbiddenException('Access denied');

    // Increment view count (fire-and-forget)
    this.prisma.communityPost.update({ where: { id }, data: { viewCount: { increment: 1 } } }).catch(() => {});

    // Enrich with author info
    const authorIds = [post.authorId, ...post.comments.flatMap((c) => [c.authorId, ...c.replies.map((r) => r.authorId)])];
    const authors = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(authorIds)] } },
      select: { id: true, firstName: true, lastName: true, avatar: true, role: true },
    });
    const authorMap = Object.fromEntries(authors.map((a) => [a.id, a]));

    return {
      ...post,
      author: authorMap[post.authorId] || null,
      reactionSummary: this.summarizeReactions(post.reactions, user.userId || user.id),
      pollSummary: post.poll ? this.summarizePoll(post.poll, user.userId || user.id) : null,
      comments: post.comments.map((c) => ({
        ...c,
        author: authorMap[c.authorId] || null,
        replies: c.replies.map((r) => ({ ...r, author: authorMap[r.authorId] || null })),
      })),
    };
  }

  async createPost(dto: CreatePostDto, user: any) {
    const audience = dto.audience || CommunityAudience.ALL;

    if (!this.canCreateForAudience(user, audience)) {
      throw new ForbiddenException('You cannot post to this audience');
    }

    if (dto.postType === CommunityPostType.POLL) {
      if (!dto.pollQuestion || !dto.pollOptions || dto.pollOptions.length < 2) {
        throw new BadRequestException('Poll requires a question and at least 2 options');
      }
    }

    if (audience === CommunityAudience.CLASS_SPECIFIC && !dto.classId) {
      throw new BadRequestException('classId is required for CLASS_SPECIFIC audience');
    }

    const post = await this.prisma.communityPost.create({
      data: {
        authorId: user.userId || user.id,
        title: dto.title,
        content: dto.content,
        mediaUrls: dto.mediaUrls || [],
        postType: dto.postType || CommunityPostType.GENERAL,
        audience,
        classId: dto.classId,
        isApproved: true, // auto-approve; can add moderation later
        ...(dto.postType === CommunityPostType.POLL
          ? {
              poll: {
                create: {
                  question: dto.pollQuestion!,
                  options: dto.pollOptions!,
                  expiresAt: dto.pollExpiresAt ? new Date(dto.pollExpiresAt) : null,
                },
              },
            }
          : {}),
      },
      include: { poll: true },
    });

    // Emit real-time event to all connected users in audience room
    this.eventsGateway.notifyRoom(`community:${audience.toLowerCase()}`, 'community:new_post', {
      postId: post.id,
      authorId: user.userId || user.id,
      preview: post.content.slice(0, 100),
    });

    this.logger.log(`Community post created: ${post.id} by ${user.userId || user.id}`);
    return post;
  }

  async updatePost(id: string, dto: UpdatePostDto, user: any) {
    const post = await this.prisma.communityPost.findFirst({ where: { id, isDeleted: false } });
    if (!post) throw new NotFoundException('Post not found');

    if (post.authorId !== (user.userId || user.id) && !this.isAdminOrSuperAdmin(user)) {
      throw new ForbiddenException('You can only edit your own posts');
    }

    return this.prisma.communityPost.update({
      where: { id },
      data: {
        title: dto.title ?? post.title,
        content: dto.content ?? post.content,
        mediaUrls: dto.mediaUrls ?? post.mediaUrls,
      },
    });
  }

  async deletePost(id: string, user: any) {
    const post = await this.prisma.communityPost.findFirst({ where: { id, isDeleted: false } });
    if (!post) throw new NotFoundException('Post not found');

    if (post.authorId !== (user.userId || user.id) && !this.isAdminOrSuperAdmin(user)) {
      throw new ForbiddenException('You can only delete your own posts');
    }

    await this.prisma.communityPost.update({
      where: { id },
      data: { isDeleted: true, deletedBy: user.userId || user.id },
    });

    this.eventsGateway.notifyRoom(`community:${post.audience.toLowerCase()}`, 'community:post_deleted', { postId: id });
    return { message: 'Post deleted' };
  }

  async pinPost(id: string, user: any) {
    if (!this.isAdminOrSuperAdmin(user)) throw new ForbiddenException('Only admins can pin posts');

    const post = await this.prisma.communityPost.findFirst({ where: { id, isDeleted: false } });
    if (!post) throw new NotFoundException('Post not found');

    const updated = await this.prisma.communityPost.update({
      where: { id },
      data: { isPinned: !post.isPinned },
    });

    return { isPinned: updated.isPinned };
  }

  // ─── Comments ──────────────────────────────────────────────────────────────

  async addComment(postId: string, dto: CreateCommentDto, user: any) {
    const post = await this.prisma.communityPost.findFirst({ where: { id: postId, isDeleted: false } });
    if (!post) throw new NotFoundException('Post not found');
    if (!this.canViewAudience(user, post.audience)) throw new ForbiddenException('Access denied');

    if (dto.parentId) {
      const parent = await this.prisma.communityComment.findFirst({ where: { id: dto.parentId, postId } });
      if (!parent) throw new NotFoundException('Parent comment not found');
    }

    const comment = await this.prisma.communityComment.create({
      data: {
        postId,
        authorId: user.userId || user.id,
        content: dto.content,
        parentId: dto.parentId,
      },
    });

    const author = await this.prisma.user.findUnique({
      where: { id: user.userId || user.id },
      select: { id: true, firstName: true, lastName: true, avatar: true, role: true },
    });

    // Notify post author (if different user)
    if (post.authorId !== (user.userId || user.id)) {
      await this.notificationsService.createNotification({
        userId: post.authorId,
        title: 'New Comment on your post',
        message: `${author?.firstName} commented: "${dto.content.slice(0, 60)}..."`,
        type: 'COMMUNITY_COMMENT',
        entityType: 'CommunityPost',
        entityId: postId,
      });
    }

    // Real-time emit
    this.eventsGateway.notifyRoom(`post:${postId}`, 'community:new_comment', {
      ...comment,
      author,
    });

    return { ...comment, author };
  }

  async deleteComment(commentId: string, user: any) {
    const comment = await this.prisma.communityComment.findFirst({ where: { id: commentId, isDeleted: false } });
    if (!comment) throw new NotFoundException('Comment not found');

    if (comment.authorId !== (user.userId || user.id) && !this.isAdminOrSuperAdmin(user)) {
      throw new ForbiddenException('You can only delete your own comments');
    }

    await this.prisma.communityComment.update({
      where: { id: commentId },
      data: { isDeleted: true },
    });

    return { message: 'Comment deleted' };
  }

  // ─── Reactions ─────────────────────────────────────────────────────────────

  async toggleReaction(postId: string, type: string, user: any) {
    const post = await this.prisma.communityPost.findFirst({ where: { id: postId, isDeleted: false } });
    if (!post) throw new NotFoundException('Post not found');

    const existing = await this.prisma.communityReaction.findUnique({
      where: { postId_userId: { postId, userId: user.userId || user.id } },
    });

    if (existing) {
      if (existing.type === type) {
        // Remove reaction (toggle off)
        await this.prisma.communityReaction.delete({ where: { postId_userId: { postId, userId: user.userId || user.id } } });
        return { action: 'removed', type };
      } else {
        // Change reaction type
        await this.prisma.communityReaction.update({
          where: { postId_userId: { postId, userId: user.userId || user.id } },
          data: { type: type as any },
        });
        return { action: 'changed', type };
      }
    }

    await this.prisma.communityReaction.create({ data: { postId, userId: user.userId || user.id, type: type as any } });

    // Notify post author
    if (post.authorId !== (user.userId || user.id)) {
      const reactor = await this.prisma.user.findUnique({
        where: { id: user.userId || user.id },
        select: { firstName: true, lastName: true },
      });
      await this.notificationsService.createNotification({
        userId: post.authorId,
        title: 'Someone reacted to your post',
        message: `${reactor?.firstName} reacted with ${type} to your post`,
        type: 'COMMUNITY_REACTION',
        entityType: 'CommunityPost',
        entityId: postId,
      });
    }

    return { action: 'added', type };
  }

  // ─── Polls ─────────────────────────────────────────────────────────────────

  async votePoll(pollId: string, option: string, user: any) {
    const poll = await this.prisma.communityPoll.findUnique({
      where: { id: pollId },
      include: { post: true },
    });
    if (!poll) throw new NotFoundException('Poll not found');
    if (!poll.options.includes(option)) throw new BadRequestException('Invalid poll option');
    if (poll.expiresAt && new Date() > poll.expiresAt) throw new BadRequestException('Poll has expired');
    if (!this.canViewAudience(user, poll.post.audience)) throw new ForbiddenException('Access denied');

    const existing = await this.prisma.communityPollVote.findUnique({
      where: { pollId_userId: { pollId, userId: user.userId || user.id } },
    });

    if (existing) {
      // Change vote
      await this.prisma.communityPollVote.update({
        where: { pollId_userId: { pollId, userId: user.userId || user.id } },
        data: { option },
      });
    } else {
      await this.prisma.communityPollVote.create({ data: { pollId, userId: user.userId || user.id, option } });
    }

    // Return updated poll summary
    const updatedPoll = await this.prisma.communityPoll.findUnique({
      where: { id: pollId },
      include: { votes: { select: { userId: true, option: true } } },
    });

    return this.summarizePoll(updatedPoll!, user.userId || user.id);
  }

  // ─── Utils ─────────────────────────────────────────────────────────────────

  private summarizeReactions(reactions: { userId: string; type: string }[], userId: string) {
    const counts: Record<string, number> = {};
    for (const r of reactions) {
      counts[r.type] = (counts[r.type] || 0) + 1;
    }
    const myReaction = reactions.find((r) => r.userId === userId)?.type || null;
    return { counts, total: reactions.length, myReaction };
  }

  private summarizePoll(poll: any, userId: string) {
    const votes = poll.votes || [];
    const counts: Record<string, number> = {};
    for (const v of votes) counts[v.option] = (counts[v.option] || 0) + 1;
    const myVote = votes.find((v: any) => v.userId === userId)?.option || null;
    return { id: poll.id, question: poll.question, options: poll.options, counts, total: votes.length, myVote, expiresAt: poll.expiresAt };
  }

  async getStats() {
    const [totalPosts, postsToday, totalComments] = await Promise.all([
      this.prisma.communityPost.count({ where: { isDeleted: false } }),
      this.prisma.communityPost.count({
        where: {
          isDeleted: false,
          createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
        },
      }),
      this.prisma.communityComment.count({ where: { isDeleted: false } }),
    ]);
    return { totalPosts, postsToday, totalComments };
  }

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async sendDailyCommunityReport() {
    this.logger.debug('Running CRON: Daily Community Activity Report');
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    const postsYesterday = await this.prisma.communityPost.count({
      where: {
        isDeleted: false,
        createdAt: { gte: yesterday },
      },
    });

    if (postsYesterday === 0) return;

    // Send notification to all admins
    const admins = await this.prisma.user.findMany({
      where: { role: { in: ['ADMIN', 'SUPER_ADMIN'] } },
      select: { id: true },
    });

    for (const admin of admins) {
      await this.notificationsService.createNotification({
        userId: admin.id,
        title: 'Daily Community Report',
        message: `There were ${postsYesterday} new posts in the community yesterday.`,
        type: 'SYSTEM',
      });
    }
    this.logger.log(`Sent daily community report to ${admins.length} admins.`);
  }
}
