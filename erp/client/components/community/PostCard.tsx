'use client';

import { useState } from 'react';
import { Post, communityAPI } from '@/lib/api/community';
import { useAuth } from '@/contexts/auth-context';
import { useSocket } from '@/contexts/SocketContext';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ReactionBar } from './ReactionBar';
import { PollRenderer } from './PollRenderer';
import { formatDistanceToNow } from 'date-fns';
import { Pin, Trash2, Eye, MessageSquare, MoreHorizontal, ExternalLink } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toast } from 'sonner';
import Link from 'next/link';

const POST_TYPE_COLORS: Record<string, string> = {
  GENERAL: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  ANNOUNCEMENT: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
  QUESTION: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300',
  EVENT: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
  POLL: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300',
  RESOURCE: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300',
};

const AUDIENCE_LABEL: Record<string, string> = {
  ALL: '🌐 All',
  TEACHERS: '🎓 Teachers',
  STUDENTS: '📚 Students',
  PARENTS: '👨‍👩‍👧 Parents',
  CLASS_SPECIFIC: '🏫 Class',
};

interface PostCardProps {
  post: Post;
  onDelete?: (id: string) => void;
  expandComments?: boolean;
}

import { useEffect } from 'react';

export function PostCard({ post: initialPost, onDelete, expandComments = false }: PostCardProps) {
  const { user } = useAuth();
  const { socket } = useSocket();
  const [post, setPost] = useState(initialPost);
  const [expanded, setExpanded] = useState(expandComments);
  const [isDeleting, setIsDeleting] = useState(false);

  // Sync with parent prop changes (e.g. after real-time socket update on feed)
  useEffect(() => {
    setPost(initialPost);
  }, [initialPost]);

  const isOwn = user?.id === post.authorId;
  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';
  const authorName = `${post.author?.firstName || ''} ${post.author?.lastName || ''}`.trim() || 'Unknown';
  const initials = (post.author?.firstName?.[0] || '') + (post.author?.lastName?.[0] || '');
  const contentPreview = post.content.length > 280 && !expanded ? post.content.slice(0, 280) + '...' : post.content;

  const handleDelete = async () => {
    if (!confirm('Delete this post?')) return;
    setIsDeleting(true);
    try {
      await communityAPI.deletePost(post.id);
      onDelete?.(post.id);
      toast.success('Post deleted');
    } catch {
      toast.error('Failed to delete post');
      setIsDeleting(false);
    }
  };

  const handlePin = async () => {
    try {
      const { isPinned } = await communityAPI.pinPost(post.id);
      setPost((p) => ({ ...p, isPinned }));
      toast.success(isPinned ? 'Post pinned' : 'Post unpinned');
    } catch {
      toast.error('Failed to pin post');
    }
  };

  return (
    <article className={`rounded-2xl border bg-card shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden ${post.isPinned ? 'border-primary/30 ring-1 ring-primary/20' : 'border-border/50'} ${isDeleting ? 'opacity-50 pointer-events-none' : ''}`}>
      {post.isPinned && (
        <div className="flex items-center gap-1.5 bg-primary/5 border-b border-primary/10 px-4 py-1.5 text-xs font-semibold text-primary">
          <Pin className="h-3 w-3" /> Pinned Post
        </div>
      )}
      <div className="p-4 md:p-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5">
            <Avatar className="h-9 w-9 border border-border/50">
              {post.author?.avatar && <AvatarImage src={post.author.avatar} />}
              <AvatarFallback className="text-xs font-bold bg-gradient-to-br from-primary/20 to-primary/10 text-primary">
                {initials || '?'}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="text-sm font-semibold text-foreground leading-tight">{authorName}</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[10px] text-muted-foreground capitalize">
                  {post.author?.role?.toLowerCase().replace('_', ' ')}
                </span>
                <span className="text-[10px] text-muted-foreground">·</span>
                <span className="text-[10px] text-muted-foreground">
                  {formatDistanceToNow(new Date(post.createdAt), { addSuffix: true })}
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Badge className={`text-[10px] px-2 py-0.5 border-0 font-semibold ${POST_TYPE_COLORS[post.postType]}`}>
              {post.postType}
            </Badge>
            <span className="text-[10px] text-muted-foreground hidden sm:block">{AUDIENCE_LABEL[post.audience] || post.audience}</span>
            {(isOwn || isAdmin) && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-7 w-7">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem asChild>
                    <Link href={`/dashboard/community/${post.id}`} className="flex items-center gap-2">
                      <ExternalLink className="h-4 w-4" /> View Full Post
                    </Link>
                  </DropdownMenuItem>
                  {isAdmin && (
                    <DropdownMenuItem onClick={handlePin} className="flex items-center gap-2">
                      <Pin className="h-4 w-4" />
                      {post.isPinned ? 'Unpin Post' : 'Pin Post'}
                    </DropdownMenuItem>
                  )}
                  {(isOwn || isAdmin) && (
                    <DropdownMenuItem
                      onClick={handleDelete}
                      className="flex items-center gap-2 text-destructive focus:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" /> Delete Post
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>

        {/* Title */}
        {post.title && (
          <h3 className="text-base font-bold text-foreground mb-1.5">{post.title}</h3>
        )}

        {/* Content */}
        <p className="text-sm text-foreground/85 leading-relaxed whitespace-pre-wrap">{contentPreview}</p>
        {post.content.length > 280 && (
          <button
            onClick={() => setExpanded(!expanded)}
            className="text-xs text-primary hover:text-primary/80 font-medium mt-1 transition-colors"
          >
            {expanded ? 'Show less' : 'Read more'}
          </button>
        )}

        {/* Media Gallery */}
        {post.mediaUrls?.length > 0 && (
          <div className={`mt-3 grid gap-1.5 rounded-xl overflow-hidden ${post.mediaUrls.length === 1 ? 'grid-cols-1' : post.mediaUrls.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
            {post.mediaUrls.slice(0, 3).map((url, i) => (
              <div key={i} className="relative aspect-video bg-muted">
                <img src={url} alt={`Media ${i + 1}`} className="w-full h-full object-cover" />
                {i === 2 && post.mediaUrls.length > 3 && (
                  <div className="absolute inset-0 bg-black/50 flex items-center justify-center text-white font-bold text-lg">
                    +{post.mediaUrls.length - 3}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Poll */}
        {post.pollSummary && (
          <PollRenderer
            poll={post.pollSummary}
            onVote={(updated) => setPost((p) => ({ ...p, pollSummary: updated }))}
          />
        )}

        {/* Footer: Reactions + Stats */}
        <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-border/30">
          <ReactionBar
            postId={post.id}
            reactionSummary={post.reactionSummary}
            onReactionChange={(newSummary) => setPost((p) => ({ ...p, reactionSummary: newSummary }))}
          />
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <Link
              href={`/dashboard/community/${post.id}`}
              className="flex items-center gap-1 hover:text-foreground transition-colors"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>{post.commentCount} comment{post.commentCount !== 1 ? 's' : ''}</span>
            </Link>
            <span className="flex items-center gap-1">
              <Eye className="h-3.5 w-3.5" />
              <span>{post.viewCount}</span>
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
