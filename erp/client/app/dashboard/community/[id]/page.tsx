'use client';

import { useState, useEffect } from 'react';
import { communityAPI, Post, Comment } from '@/lib/api/community';
import { PostCard } from '@/components/community/PostCard';
import { CommentsSection } from '@/components/community/CommentsSection';
import { useSocket } from '@/contexts/SocketContext';
import { Loader2, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { toast } from 'sonner';

export default function PostDetailPage() {
  const params = useParams();
  const id = params?.id as string;
  const { socket } = useSocket();

  const [post, setPost] = useState<(Post & { comments: Comment[] }) | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    communityAPI.getPost(id)
      .then((data) => setPost(data))
      .catch(() => toast.error('Failed to load post'))
      .finally(() => setLoading(false));
  }, [id]);

  // Join post room for real-time comments
  useEffect(() => {
    if (!socket || !id) return;
    socket.emit('join_post', id);
    return () => { socket.emit('leave_post', id); };
  }, [socket, id]);

  // Real-time new comment from other users
  useEffect(() => {
    if (!socket || !post) return;
    const handleNewComment = (comment: Comment) => {
      setPost((prev) => {
        if (!prev) return prev;
        if (comment.parentId) {
          // Avoid duplicate replies (optimistic UI might have added it already)
          const parent = prev.comments.find((c) => c.id === comment.parentId);
          if (parent?.replies?.some((r) => r.id === comment.id)) return prev;
          
          return {
            ...prev,
            comments: prev.comments.map((c) =>
              c.id === comment.parentId
                ? { ...c, replies: [...(c.replies || []), comment] }
                : c
            ),
          };
        }
        // Check if already added (optimistic) by checking ID
        if (prev.comments.some((c) => c.id === comment.id)) return prev;
        return { ...prev, comments: [...prev.comments, { ...comment, replies: [] }] };
      });
    };
    socket.on('community:new_comment', handleNewComment);
    return () => { socket.off('community:new_comment', handleNewComment); };
  }, [socket, post]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="max-w-2xl mx-auto text-center py-20">
        <p className="text-lg font-semibold">Post not found</p>
        <Link href="/dashboard/community">
          <Button className="mt-4" variant="outline">← Back to Community</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-4 pb-10">
      <Link
        href="/dashboard/community"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Community
      </Link>

      {/* Full post */}
      <PostCard post={post} expandComments />

      {/* Comments section */}
      <div className="rounded-2xl border border-border/50 bg-card p-4 shadow-sm">
        <CommentsSection postId={post.id} initialComments={post.comments} />
      </div>
    </div>
  );
}
