'use client';

import { useState, useRef } from 'react';
import { communityAPI, Comment } from '@/lib/api/community';
import { useAuth } from '@/contexts/auth-context';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { formatDistanceToNow } from 'date-fns';
import { Trash2, Reply, ChevronDown, ChevronUp } from 'lucide-react';
import { toast } from 'sonner';

interface CommentItemProps {
  comment: Comment;
  depth?: number;
  onDelete: (id: string) => void;
  onReply?: (parentId: string, authorName: string) => void;
}

function CommentItem({ comment, depth = 0, onDelete, onReply }: CommentItemProps) {
  const { user } = useAuth();
  const [showReplies, setShowReplies] = useState(true);
  const isOwn = user?.id === comment.authorId;
  const authorName = `${comment.author?.firstName || ''} ${comment.author?.lastName || ''}`.trim() || 'Unknown';
  const initials = (comment.author?.firstName?.[0] || '') + (comment.author?.lastName?.[0] || '');

  return (
    <div className={`flex gap-2.5 ${depth > 0 ? 'ml-8 mt-2' : 'mt-3'}`}>
      <Avatar className="h-7 w-7 shrink-0 mt-0.5">
        {comment.author?.avatar && <AvatarImage src={comment.author.avatar} />}
        <AvatarFallback className="text-xs bg-primary/10 text-primary">{initials || '?'}</AvatarFallback>
      </Avatar>
      <div className="flex-1">
        <div className="rounded-xl bg-muted/40 px-3 py-2 border border-border/30">
          <div className="flex items-center gap-2 mb-0.5">
            <span className="text-xs font-semibold text-foreground">{authorName}</span>
            <span className="text-[10px] text-muted-foreground capitalize">{comment.author?.role?.toLowerCase()}</span>
            <span className="text-[10px] text-muted-foreground ml-auto">
              {formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true })}
            </span>
          </div>
          <p className="text-sm text-foreground/90 leading-relaxed">{comment.content}</p>
        </div>
        <div className="flex items-center gap-2 mt-1 ml-1">
          {depth === 0 && onReply && (
            <button
              className="text-[11px] text-muted-foreground hover:text-primary font-medium flex items-center gap-1 transition-colors"
              onClick={() => onReply(comment.id, authorName)}
            >
              <Reply className="h-3 w-3" /> Reply
            </button>
          )}
          {isOwn && (
            <button
              className="text-[11px] text-muted-foreground hover:text-destructive font-medium flex items-center gap-1 transition-colors"
              onClick={() => onDelete(comment.id)}
            >
              <Trash2 className="h-3 w-3" /> Delete
            </button>
          )}
          {comment.replies && comment.replies.length > 0 && (
            <button
              className="text-[11px] text-muted-foreground hover:text-foreground font-medium flex items-center gap-1 transition-colors"
              onClick={() => setShowReplies(!showReplies)}
            >
              {showReplies ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
              {comment.replies.length} {comment.replies.length === 1 ? 'reply' : 'replies'}
            </button>
          )}
        </div>
        {showReplies && comment.replies?.map((reply) => (
          <CommentItem key={reply.id} comment={reply} depth={1} onDelete={onDelete} />
        ))}
      </div>
    </div>
  );
}

interface CommentsSectionProps {
  postId: string;
  initialComments: Comment[];
}

export function CommentsSection({ postId, initialComments }: CommentsSectionProps) {
  const [comments, setComments] = useState<Comment[]>(initialComments);
  const [newComment, setNewComment] = useState('');
  const [replyTo, setReplyTo] = useState<{ id: string; name: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const handleSubmit = async () => {
    const text = newComment.trim();
    if (!text || submitting) return;
    setSubmitting(true);
    try {
      const comment = await communityAPI.addComment(postId, {
        content: text,
        parentId: replyTo?.id,
      });
      if (replyTo) {
        setComments((prev) =>
          prev.map((c) =>
            c.id === replyTo.id ? { ...c, replies: [...(c.replies || []), comment] } : c
          )
        );
      } else {
        setComments((prev) => [...prev, { ...comment, replies: [] }]);
      }
      setNewComment('');
      setReplyTo(null);
      toast.success('Comment added');
    } catch {
      toast.error('Failed to add comment');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await communityAPI.deleteComment(id);
      // Remove from top-level or from replies
      setComments((prev) =>
        prev
          .filter((c) => c.id !== id)
          .map((c) => ({ ...c, replies: (c.replies || []).filter((r) => r.id !== id) }))
      );
      toast.success('Comment deleted');
    } catch {
      toast.error('Failed to delete comment');
    }
  };

  const handleReply = (parentId: string, authorName: string) => {
    setReplyTo({ id: parentId, name: authorName });
    inputRef.current?.focus();
  };

  return (
    <div className="mt-4 border-t border-border/50 pt-4">
      <h4 className="text-sm font-semibold text-foreground mb-2">
        Comments ({comments.length + comments.reduce((acc, c) => acc + (c.replies?.length || 0), 0)})
      </h4>

      {comments.map((comment) => (
        <CommentItem
          key={comment.id}
          comment={comment}
          onDelete={handleDelete}
          onReply={handleReply}
        />
      ))}

      {/* Comment Input */}
      <div className="mt-4 space-y-2">
        {replyTo && (
          <div className="flex items-center gap-2 text-xs text-primary bg-primary/5 px-3 py-1.5 rounded-lg">
            <Reply className="h-3 w-3" />
            Replying to <strong>{replyTo.name}</strong>
            <button className="ml-auto text-muted-foreground hover:text-foreground" onClick={() => setReplyTo(null)}>✕</button>
          </div>
        )}
        <div className="flex gap-2">
          <textarea
            ref={inputRef}
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit(); } }}
            placeholder={replyTo ? `Reply to ${replyTo.name}...` : 'Write a comment...'}
            rows={2}
            className="flex-1 resize-none rounded-xl border border-border/50 bg-muted/30 px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all"
          />
          <Button
            size="sm"
            onClick={handleSubmit}
            disabled={!newComment.trim() || submitting}
            className="self-end"
          >
            {submitting ? '...' : 'Post'}
          </Button>
        </div>
      </div>
    </div>
  );
}
