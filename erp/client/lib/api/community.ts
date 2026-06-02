import client from './client';

export interface Post {
  id: string;
  authorId: string;
  author?: { id: string; firstName: string; lastName: string; avatar?: string; role: string };
  title?: string;
  content: string;
  mediaUrls: string[];
  postType: string;
  audience: string;
  classId?: string;
  isPinned: boolean;
  viewCount: number;
  commentCount: number;
  createdAt: string;
  updatedAt: string;
  reactionSummary: { counts: Record<string, number>; total: number; myReaction: string | null };
  pollSummary?: PollSummary | null;
}

export interface PollSummary {
  id: string;
  question: string;
  options: string[];
  counts: Record<string, number>;
  total: number;
  myVote: string | null;
  expiresAt?: string;
}

export interface Comment {
  id: string;
  postId: string;
  authorId: string;
  author?: { id: string; firstName: string; lastName: string; avatar?: string; role: string };
  content: string;
  parentId?: string;
  createdAt: string;
  replies?: Comment[];
}

export const communityAPI = {
  getPosts: async (params?: {
    cursor?: string;
    limit?: number;
    postType?: string;
    audience?: string;
    classId?: string;
  }) => {
    const response = await client.get('/community/posts', { params });
    return response.data as { posts: Post[]; nextCursor: string | null; hasMore: boolean };
  },

  getPost: async (id: string) => {
    const response = await client.get(`/community/posts/${id}`);
    return response.data as Post & { comments: Comment[] };
  },

  createPost: async (data: {
    content: string;
    title?: string;
    postType?: string;
    audience?: string;
    classId?: string;
    mediaUrls?: string[];
    pollQuestion?: string;
    pollOptions?: string[];
    pollExpiresAt?: string;
  }) => {
    const response = await client.post('/community/posts', data);
    return response.data as Post;
  },

  updatePost: async (id: string, data: { title?: string; content?: string; mediaUrls?: string[] }) => {
    const response = await client.patch(`/community/posts/${id}`, data);
    return response.data as Post;
  },

  deletePost: async (id: string) => {
    const response = await client.delete(`/community/posts/${id}`);
    return response.data;
  },

  pinPost: async (id: string) => {
    const response = await client.patch(`/community/posts/${id}/pin`);
    return response.data;
  },

  addComment: async (postId: string, data: { content: string; parentId?: string }) => {
    const response = await client.post(`/community/posts/${postId}/comments`, data);
    return response.data as Comment;
  },

  deleteComment: async (id: string) => {
    const response = await client.delete(`/community/comments/${id}`);
    return response.data;
  },

  reactToPost: async (postId: string, type: string) => {
    const response = await client.post(`/community/posts/${postId}/react`, { type });
    return response.data;
  },

  votePoll: async (pollId: string, option: string) => {
    const response = await client.post(`/community/polls/${pollId}/vote`, { option });
    return response.data as PollSummary;
  },

  getStats: async () => {
    const response = await client.get('/community/stats');
    return response.data as { totalPosts: number; postsToday: number; totalComments: number };
  },
};
