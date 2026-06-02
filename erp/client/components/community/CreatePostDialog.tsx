'use client';

import { useState, useRef, useCallback } from 'react';
import { communityAPI } from '@/lib/api/community';
import apiClient from '@/lib/api/client';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Plus, X, Image as ImageIcon, BarChart2, Upload, Loader2 } from 'lucide-react';

const POST_TYPES = ['GENERAL', 'ANNOUNCEMENT', 'QUESTION', 'EVENT', 'POLL', 'RESOURCE'];
const AUDIENCES = ['ALL', 'TEACHERS', 'STUDENTS', 'PARENTS', 'CLASS_SPECIFIC'];
const MAX_FILES = 5;
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

interface CreatePostDialogProps {
  onCreated?: () => void;
  userRole?: string;
}

export function CreatePostDialog({ onCreated, userRole }: CreatePostDialogProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const [content, setContent] = useState('');
  const [title, setTitle] = useState('');
  const [postType, setPostType] = useState('GENERAL');
  const [audience, setAudience] = useState('ALL');
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);

  // Poll
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [pollExpiresAt, setPollExpiresAt] = useState('');

  const reset = () => {
    setContent(''); setTitle(''); setPostType('GENERAL'); setAudience('ALL');
    setMediaUrls([]); setPollQuestion(''); setPollOptions(['', '']);
    setPollExpiresAt(''); setUploading(false);
  };

  const uploadFile = async (file: File): Promise<string | null> => {
    if (file.size > MAX_FILE_SIZE) {
      toast.error(`File "${file.name}" exceeds 5MB limit`);
      return null;
    }
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
      toast.error(`File "${file.name}" is not a supported format`);
      return null;
    }
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'edusphere-community');
      const res = await apiClient.post('/media/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data?.data?.url || null;
    } catch (err) {
      console.error('Upload failed:', err);
      toast.error(`Failed to upload "${file.name}"`);
      return null;
    }
  };

  const handleFiles = useCallback(async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    const remaining = MAX_FILES - mediaUrls.length;
    if (remaining <= 0) {
      toast.error(`Maximum ${MAX_FILES} files allowed`);
      return;
    }
    const toUpload = fileArray.slice(0, remaining);
    setUploading(true);
    const urls: string[] = [];
    for (const file of toUpload) {
      const url = await uploadFile(file);
      if (url) urls.push(url);
    }
    if (urls.length > 0) {
      setMediaUrls((prev) => [...prev, ...urls]);
    }
    setUploading(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mediaUrls.length]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  }, [handleFiles]);

  const handleSubmit = async () => {
    if (!content.trim()) { toast.error('Content is required'); return; }
    if (postType === 'POLL') {
      if (!pollQuestion.trim()) { toast.error('Poll question is required'); return; }
      if (pollOptions.filter((o) => o.trim()).length < 2) { toast.error('Add at least 2 poll options'); return; }
    }
    setLoading(true);
    try {
      await communityAPI.createPost({
        content: content.trim(),
        title: title.trim() || undefined,
        postType,
        audience,
        mediaUrls,
        ...(postType === 'POLL' ? {
          pollQuestion: pollQuestion.trim(),
          pollOptions: pollOptions.filter((o) => o.trim()),
          pollExpiresAt: pollExpiresAt || undefined,
        } : {}),
      });
      toast.success('Post created!');
      reset();
      setOpen(false);
      onCreated?.();
    } catch {
      toast.error('Failed to create post');
    } finally {
      setLoading(false);
    }
  };

  const addPollOption = () => {
    if (pollOptions.length < 6) setPollOptions((prev) => [...prev, '']);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset(); }}>
      <DialogTrigger asChild>
        <Button className="gap-2 shadow-md">
          <Plus className="h-4 w-4" /> Create Post
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create a Community Post</DialogTitle>
          <DialogDescription>Share something with your school community</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          {/* Post Type */}
          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5 block">Post Type</label>
            <div className="flex flex-wrap gap-1.5">
              {POST_TYPES.map((type) => (
                <button
                  key={type}
                  onClick={() => setPostType(type)}
                  className={`px-3 py-1 rounded-full text-xs font-medium border transition-all ${postType === type ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:border-primary/50'}`}
                >
                  {type === 'POLL' && <BarChart2 className="h-3 w-3 inline mr-1" />}
                  {type.charAt(0) + type.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>

          {/* Audience */}
          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5 block">Audience</label>
            <div className="flex flex-wrap gap-1.5">
              {AUDIENCES.map((aud) => (
                <button
                  key={aud}
                  onClick={() => setAudience(aud)}
                  className={`px-3 py-1 rounded-full text-xs font-medium border transition-all ${audience === aud ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:border-primary/50'}`}
                >
                  {aud === 'ALL' ? '🌐' : aud === 'TEACHERS' ? '🎓' : aud === 'STUDENTS' ? '📚' : aud === 'PARENTS' ? '👨‍👩‍👧' : '🏫'}{' '}
                  {aud.charAt(0) + aud.slice(1).toLowerCase().replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          {/* Title (optional) */}
          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5 block">Title (optional)</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Give your post a title..."
              maxLength={200}
              className="w-full rounded-xl border border-border/50 bg-muted/30 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all"
            />
          </div>

          {/* Content */}
          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5 block">Content *</label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="What's on your mind? Share with the community..."
              rows={4}
              maxLength={5000}
              className="w-full resize-none rounded-xl border border-border/50 bg-muted/30 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all"
            />
            <p className="text-[10px] text-muted-foreground text-right">{content.length}/5000</p>
          </div>

          {/* Poll Creator */}
          {postType === 'POLL' && (
            <div className="space-y-3 border border-border/50 rounded-xl p-3 bg-muted/20">
              <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider">Poll Setup</h4>
              <input
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="Poll question..."
                className="w-full rounded-xl border border-border/50 bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
              {pollOptions.map((opt, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    value={opt}
                    onChange={(e) => setPollOptions((prev) => { const n = [...prev]; n[i] = e.target.value; return n; })}
                    placeholder={`Option ${i + 1}`}
                    className="flex-1 rounded-xl border border-border/50 bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                  {i >= 2 && (
                    <button onClick={() => setPollOptions((prev) => prev.filter((_, j) => j !== i))} className="text-muted-foreground hover:text-destructive">
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
              {pollOptions.length < 6 && (
                <button onClick={addPollOption} className="text-xs text-primary hover:text-primary/80 font-medium flex items-center gap-1">
                  <Plus className="h-3 w-3" /> Add option
                </button>
              )}
              <div>
                <label className="text-xs text-muted-foreground">Poll ends (optional)</label>
                <input
                  type="datetime-local"
                  value={pollExpiresAt}
                  onChange={(e) => setPollExpiresAt(e.target.value)}
                  className="w-full mt-1 rounded-xl border border-border/50 bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
            </div>
          )}

          {/* Media Upload — Local Files */}
          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <ImageIcon className="h-3 w-3" /> Media (up to {MAX_FILES} images)
            </label>

            {/* Hidden file input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  handleFiles(e.target.files);
                  e.target.value = '';
                }
              }}
            />

            {/* Drop Zone */}
            <div
              className={`relative border-2 border-dashed rounded-xl p-4 text-center transition-all cursor-pointer ${
                dragActive ? 'border-primary bg-primary/5' : 'border-border/50 hover:border-primary/40 bg-muted/20'
              } ${uploading ? 'pointer-events-none opacity-60' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              onClick={() => !uploading && fileInputRef.current?.click()}
            >
              {uploading ? (
                <div className="flex flex-col items-center gap-2 py-2">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  <p className="text-xs text-muted-foreground">Uploading...</p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2 py-2">
                  <Upload className="h-6 w-6 text-muted-foreground" />
                  <p className="text-xs text-muted-foreground">
                    <span className="text-primary font-medium">Click to browse</span> or drag & drop
                  </p>
                  <p className="text-[10px] text-muted-foreground/60">Images & videos, max 5MB each</p>
                </div>
              )}
            </div>

            {/* Previews */}
            {mediaUrls.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-3">
                {mediaUrls.map((url, i) => (
                  <div key={i} className="relative group">
                    <img src={url} alt="" className="h-16 w-16 rounded-lg object-cover border border-border/50 shadow-sm" />
                    <button
                      onClick={(e) => { e.stopPropagation(); setMediaUrls((prev) => prev.filter((_, j) => j !== i)); }}
                      className="absolute -top-1.5 -right-1.5 bg-destructive text-white rounded-full h-5 w-5 text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-md"
                    >×</button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Submit */}
          <div className="flex gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)} className="flex-1">Cancel</Button>
            <Button onClick={handleSubmit} disabled={loading || uploading || !content.trim()} className="flex-1">
              {loading ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Posting...</> : 'Post'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
