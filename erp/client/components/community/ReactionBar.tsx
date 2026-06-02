'use client';

import { useState } from 'react';
import { communityAPI } from '@/lib/api/community';
import { toast } from 'sonner';

const REACTIONS = [
  { type: 'LIKE', emoji: '👍', label: 'Like' },
  { type: 'LOVE', emoji: '❤️', label: 'Love' },
  { type: 'INSIGHTFUL', emoji: '💡', label: 'Insightful' },
  { type: 'CELEBRATE', emoji: '🎉', label: 'Celebrate' },
];

interface ReactionBarProps {
  postId: string;
  reactionSummary: {
    counts: Record<string, number>;
    total: number;
    myReaction: string | null;
  };
  onReactionChange?: (newSummary: { counts: Record<string, number>; total: number; myReaction: string | null }) => void;
}

export function ReactionBar({ postId, reactionSummary, onReactionChange }: ReactionBarProps) {
  const [summary, setSummary] = useState(reactionSummary);
  const [loading, setLoading] = useState(false);
  const [showPicker, setShowPicker] = useState(false);

  const handleReact = async (type: string) => {
    if (loading) return;
    setLoading(true);
    setShowPicker(false);

    // Optimistic update
    const prev = { ...summary };
    const isRemoving = summary.myReaction === type;
    const isChanging = summary.myReaction && summary.myReaction !== type;

    const newCounts = { ...summary.counts };
    if (summary.myReaction) {
      newCounts[summary.myReaction] = Math.max(0, (newCounts[summary.myReaction] || 0) - 1);
    }
    if (!isRemoving) {
      newCounts[type] = (newCounts[type] || 0) + 1;
    }
    const newMyReaction = isRemoving ? null : type;
    const newTotal = Object.values(newCounts).reduce((a, b) => a + b, 0);
    const optimistic = { counts: newCounts, total: newTotal, myReaction: newMyReaction };
    setSummary(optimistic);
    onReactionChange?.(optimistic);

    try {
      await communityAPI.reactToPost(postId, type);
    } catch {
      // Rollback
      setSummary(prev);
      onReactionChange?.(prev);
      toast.error('Failed to react');
    } finally {
      setLoading(false);
    }
  };

  const myReactionEmoji = REACTIONS.find((r) => r.type === summary.myReaction)?.emoji;

  return (
    <div className="flex items-center gap-2 mt-2 relative">
      {/* Main react button */}
      <button
        disabled={loading}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm border transition-all ${
          summary.myReaction
            ? 'bg-primary/10 border-primary/30 text-primary'
            : 'border-border/50 text-muted-foreground hover:bg-muted/50 hover:text-foreground'
        } ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
        onClick={() => (summary.myReaction ? handleReact(summary.myReaction) : setShowPicker(!showPicker))}
      >
        <span>{loading ? '⏳' : (myReactionEmoji || '👍')}</span>
        <span className="font-medium">{summary.myReaction ? summary.myReaction.charAt(0) + summary.myReaction.slice(1).toLowerCase() : 'React'}</span>
        {summary.total > 0 && <span className="text-xs text-muted-foreground">{summary.total}</span>}
      </button>

      {/* Reaction counts summary */}
      {summary.total > 0 && (
        <div className="flex items-center gap-0.5">
          {REACTIONS.filter((r) => (summary.counts[r.type] || 0) > 0).map((r) => (
            <span key={r.type} className="text-base" title={`${summary.counts[r.type]} ${r.label}`}>
              {r.emoji}
            </span>
          ))}
        </div>
      )}

      {/* Picker popover */}
      {showPicker && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setShowPicker(false)} />
          <div className="absolute bottom-full left-0 mb-2 z-20 bg-card border border-border rounded-2xl shadow-xl p-2 flex gap-1 animate-in slide-in-from-bottom-2 duration-200">
            {REACTIONS.map((r) => (
              <button
                key={r.type}
                className="flex flex-col items-center gap-0.5 p-2 rounded-xl hover:bg-muted transition-all hover:scale-125"
                onClick={() => handleReact(r.type)}
                title={r.label}
              >
                <span className="text-2xl">{r.emoji}</span>
                <span className="text-[10px] text-muted-foreground">{r.label}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
