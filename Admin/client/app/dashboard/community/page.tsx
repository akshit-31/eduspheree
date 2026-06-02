'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Users2, Flag, Pin, Trash2, ShieldAlert } from 'lucide-react';
import { apiClient } from '@/lib/api';

interface Post {
  id: string;
  firstName: string;
  lastName: string;
  title: string;
  content: string;
  postType: string;
  audience: string;
  isPinned: boolean;
  viewCount: number;
  commentCount: number;
  createdAt: string;
}

export default function AdminCommunityModeration() {
  const { toast } = useToast();
  const [schools, setSchools] = useState<any[]>([]);
  const [selectedSchool, setSelectedSchool] = useState<string>('');
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState<any>(null);

  useEffect(() => {
    // Fetch active schools to select from
    apiClient.get('/schools').then((res) => {
      if (res.data) {
        // the response is either an array or an object depending on api wrapper
        const schoolsArr = Array.isArray(res.data) ? res.data : (res.data.items || res.data.schools || res.data.data);
        if (schoolsArr) {
          setSchools(schoolsArr.filter((s: any) => s.deploymentStatus === 'ACTIVE'));
        }
      }
    });
    // Fetch global stats
    apiClient.get('/admin/community/stats').then((res) => {
      setStats(res.data?.data);
    });
  }, []);

  const fetchPosts = async () => {
    if (!selectedSchool) return;
    setLoading(true);
    try {
      const res = await apiClient.get(`/admin/community/posts?schoolId=${selectedSchool}`);
      setPosts(res.data?.data || []);
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to fetch posts', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPosts();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSchool]);

  const handleDelete = async (postId: string) => {
    if (!confirm('Are you sure you want to permanently delete this post?')) return;
    try {
      await apiClient.delete(`/admin/community/posts/${postId}?schoolId=${selectedSchool}`);
      setPosts(posts.filter((p) => p.id !== postId));
      toast({ title: 'Deleted', description: 'Post has been removed' });
    } catch {
      toast({ title: 'Error', description: 'Failed to delete post', variant: 'destructive' });
    }
  };

  const handlePinToggle = async (postId: string, currentPinStatus: boolean) => {
    try {
      await apiClient.patch(`/admin/community/posts/${postId}/pin?schoolId=${selectedSchool}&pin=${!currentPinStatus}`);
      setPosts(posts.map((p) => (p.id === postId ? { ...p, isPinned: !currentPinStatus } : p)));
      toast({ title: 'Success', description: `Post ${currentPinStatus ? 'unpinned' : 'pinned'}` });
    } catch {
      toast({ title: 'Error', description: 'Failed to update pin status', variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <ShieldAlert className="h-8 w-8 text-primary" /> Community Moderation
        </h1>
        <p className="text-muted-foreground mt-1">Oversee and moderate community posts across all school tenants.</p>
      </div>

      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Total Global Posts</CardTitle></CardHeader>
            <CardContent><p className="text-3xl font-bold">{stats.totalPosts}</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Active Schools (Community)</CardTitle></CardHeader>
            <CardContent><p className="text-3xl font-bold">{stats.schoolStats?.filter((s:any)=>s.postCount>0).length || 0}</p></CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Select Tenant (School)</CardTitle>
        </CardHeader>
        <CardContent>
          <select
            value={selectedSchool}
            onChange={(e) => setSelectedSchool(e.target.value)}
            className="w-full md:w-1/2 border rounded p-2 bg-background"
          >
            <option value="">-- Choose a school --</option>
            {schools.map((school) => (
              <option key={school.id} value={school.id}>{school.name} ({school.schoolCode})</option>
            ))}
          </select>
        </CardContent>
      </Card>

      {selectedSchool && (
        <Card>
          <CardHeader>
            <CardTitle>Recent Posts</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center p-10"><Loader2 className="h-8 w-8 animate-spin" /></div>
            ) : posts.length === 0 ? (
              <div className="text-center p-10 text-muted-foreground">No posts found for this school.</div>
            ) : (
              <div className="space-y-4">
                {posts.map((post) => (
                  <div key={post.id} className={`border rounded-lg p-4 ${post.isPinned ? 'border-primary ring-1 ring-primary/20 bg-primary/5' : ''}`}>
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">{post.firstName} {post.lastName}</span>
                          <Badge variant="outline">{post.postType}</Badge>
                          <Badge variant="secondary">{post.audience}</Badge>
                          {post.isPinned && <Badge className="bg-primary/20 text-primary hover:bg-primary/30"><Pin className="w-3 h-3 mr-1"/> Pinned</Badge>}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">{new Date(post.createdAt).toLocaleString()}</p>
                      </div>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => handlePinToggle(post.id, post.isPinned)}>
                          <Pin className="h-4 w-4 mr-1" /> {post.isPinned ? 'Unpin' : 'Pin'}
                        </Button>
                        <Button variant="destructive" size="sm" onClick={() => handleDelete(post.id)}>
                          <Trash2 className="h-4 w-4 mr-1" /> Delete
                        </Button>
                      </div>
                    </div>
                    {post.title && <h3 className="font-bold mb-1">{post.title}</h3>}
                    <p className="text-sm whitespace-pre-wrap">{post.content}</p>
                    <div className="flex gap-4 mt-4 text-xs text-muted-foreground">
                      <span>👁️ {post.viewCount} views</span>
                      <span>💬 {post.commentCount} comments</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
