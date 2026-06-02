import { Injectable, Logger } from '@nestjs/common';
import { TenantProxyService } from '../schools/tenant-proxy.service';
import { PrismaService } from '../../config/prisma/prisma.module';

@Injectable()
export class AdminCommunityService {
  private readonly logger = new Logger(AdminCommunityService.name);

  constructor(
    private readonly tenantProxy: TenantProxyService,
    private readonly prisma: PrismaService,
  ) {}

  async getPosts(schoolId: string, limit = 50) {
    const query = `
      SELECT p.id, p."authorId", u."firstName", u."lastName", p.title, p.content, p."postType", 
             p.audience, p."isPinned", p."viewCount", p."createdAt",
             (SELECT COUNT(*) FROM "CommunityComment" c WHERE c."postId" = p.id) as "commentCount"
      FROM "CommunityPost" p
      LEFT JOIN "User" u ON p."authorId" = u.id
      ORDER BY p."createdAt" DESC
      LIMIT $1
    `;
    return this.tenantProxy.querySchoolDB(schoolId, query, [limit]);
  }

  async deletePost(schoolId: string, postId: string) {
    const query = `DELETE FROM "CommunityPost" WHERE id = $1 RETURNING id`;
    return this.tenantProxy.querySchoolDB(schoolId, query, [postId]);
  }

  async pinPost(schoolId: string, postId: string, pin: boolean) {
    const query = `UPDATE "CommunityPost" SET "isPinned" = $1 WHERE id = $2 RETURNING id, "isPinned"`;
    return this.tenantProxy.querySchoolDB(schoolId, query, [pin, postId]);
  }

  async getGlobalStats() {
    // Loop through all provisioned schools and sum up post count
    const schools = await this.prisma.school.findMany({
      where: { deploymentStatus: 'ACTIVE' },
      select: { id: true, name: true }
    });

    let totalPosts = 0;
    const schoolStats = [];

    for (const school of schools) {
      try {
        const query = `SELECT COUNT(*)::int as count FROM "CommunityPost"`;
        const res = await this.tenantProxy.querySchoolDB(school.id, query);
        const count = res[0]?.count || 0;
        totalPosts += count;
        schoolStats.push({ schoolName: school.name, postCount: count });
      } catch (err) {
        this.logger.error(`Failed to get community stats for school ${school.id}`);
      }
    }

    return { totalPosts, schoolStats };
  }
}
