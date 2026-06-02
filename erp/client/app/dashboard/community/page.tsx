'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { communityAPI, Post } from '@/lib/api/community';
import { PostCard } from '@/components/community/PostCard';
import { CreatePostDialog } from '@/components/community/CreatePostDialog';
import { useSocket } from '@/contexts/SocketContext';
import { useAuth } from '@/contexts/auth-context';
import { Loader2, Users2, TrendingUp, MessageSquare, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

const FILTER_TYPES = ['ALL', 'GENERAL', 'ANNOUNCEMENT', 'QUESTION', 'EVENT', 'POLL', 'RESOURCE'];

export default function CommunityPage() {
  const { user } = useAuth();
  const { socket } = useSocket();

  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [filterType, setFilterType] = useState('ALL');
  const [stats, setStats] = useState({ totalPosts: 0, postsToday: 0, totalComments: 0 });
  const [newPostAlert, setNewPostAlert] = useState(false);
  const newPostsRef = useRef<Post[]>([]);

  const fetchPosts = useCallback(async (reset = true) => {
    try {
      if (reset) setLoading(true);
      else setLoadingMore(true);

      const data = await communityAPI.getPosts({
        postType: filterType !== 'ALL' ? filterType : undefined,
        cursor: reset ? undefined : cursor || undefined,
        limit: 10,
      });

      if (reset) {
        setPosts(data.posts);
        newPostsRef.current = [];
        setNewPostAlert(false);
      } else {
        setPosts((prev) => [...prev, ...data.posts]);
      }
      setCursor(data.nextCursor);
      setHasMore(data.hasMore);
    } catch {
      toast.error('Failed to load posts');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [filterType, cursor]);

  const fetchStats = useCallback(async () => {
    try {
      const s = await communityAPI.getStats();
      setStats(s);
    } catch {}
  }, []);

  useEffect(() => {
    fetchPosts(true);
    fetchStats();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterType]);

  // Real-time: listen for new posts
  useEffect(() => {
    if (!socket) return;

    const handleNewPost = (data: { postId: string; preview: string; authorId?: string }) => {
      const currentUserId = user?.id || (user as any)?.userId;
      if (data.authorId !== currentUserId) {
        setNewPostAlert(true);
      }
    };

    socket.on('community:new_post', handleNewPost);
    return () => { socket.off('community:new_post', handleNewPost); };
  }, [socket]);

  const handlePostDeleted = (id: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== id));
  };

  const handleCreated = () => {
    fetchPosts(true);
    fetchStats();
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5 pb-10">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Users2 className="h-6 w-6 text-primary" /> Community
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">Connect, share, and collaborate with your school community</p>
        </div>
        <CreatePostDialog onCreated={handleCreated} userRole={user?.role} />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Total Posts', value: stats.totalPosts, icon: TrendingUp },
          { label: 'Posted Today', value: stats.postsToday, icon: RefreshCw },
          { label: 'Comments', value: stats.totalComments, icon: MessageSquare },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-xl border border-border/50 bg-card p-3 text-center shadow-sm">
            <Icon className="h-4 w-4 text-primary mx-auto mb-1" />
            <p className="text-xl font-bold text-foreground">{value}</p>
            <p className="text-[10px] text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>

      {/* New post alert */}
      {newPostAlert && (
        <button
          onClick={() => { fetchPosts(true); }}
          className="w-full flex items-center justify-center gap-2 py-2 rounded-xl border border-primary/30 bg-primary/5 text-primary text-sm font-medium hover:bg-primary/10 transition-colors animate-pulse"
        >
          <RefreshCw className="h-3.5 w-3.5" /> New posts available — Click to refresh
        </button>
      )}

      {/* Filter Bar */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {FILTER_TYPES.map((type) => (
          <button
            key={type}
            onClick={() => setFilterType(type)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-all ${filterType === type ? 'bg-primary text-primary-foreground border-primary shadow-sm' : 'border-border/60 text-muted-foreground hover:border-primary/50 hover:text-foreground bg-card'}`}
          >
            {type === 'ALL' ? '✨ All' : type.charAt(0) + type.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {/* Posts Feed */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : posts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center gap-3">
          <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
            <Users2 className="h-8 w-8 text-primary/60" />
          </div>
          <p className="text-lg font-semibold text-foreground">No posts yet</p>
          <p className="text-sm text-muted-foreground max-w-xs">Be the first to start a conversation in this community!</p>
          <CreatePostDialog onCreated={handleCreated} userRole={user?.role} />
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} onDelete={handlePostDeleted} />
          ))}

          {hasMore && (
            <Button
              variant="outline"
              className="w-full"
              onClick={() => fetchPosts(false)}
              disabled={loadingMore}
            >
              {loadingMore ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Loading...</> : 'Load More Posts'}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
