'use client';

import { useState } from 'react';
import { communityAPI, PollSummary } from '@/lib/api/community';
import { toast } from 'sonner';

interface PollRendererProps {
  poll: PollSummary;
  onVote?: (updated: PollSummary) => void;
}

export function PollRenderer({ poll, onVote }: PollRendererProps) {
  const [current, setCurrent] = useState(poll);
  const [voting, setVoting] = useState(false);

  const isExpired = current.expiresAt ? new Date() > new Date(current.expiresAt) : false;
  const hasVoted = !!current.myVote;

  const handleVote = async (option: string) => {
    if (isExpired || voting) return;
    setVoting(true);
    try {
      const updated = await communityAPI.votePoll(current.id, option);
      setCurrent(updated);
      onVote?.(updated);
    } catch {
      toast.error('Failed to vote');
    } finally {
      setVoting(false);
    }
  };

  const getPercent = (option: string) => {
    if (!current.total) return 0;
    return Math.round(((current.counts[option] || 0) / current.total) * 100);
  };

  return (
    <div className="mt-3 rounded-xl border border-border/50 bg-muted/30 p-4 space-y-2">
      <p className="text-sm font-semibold text-foreground">{current.question}</p>
      {current.options.map((option) => {
        const pct = getPercent(option);
        const isMyVote = current.myVote === option;
        return (
          <button
            key={option}
            onClick={() => handleVote(option)}
            disabled={isExpired || voting}
            className={`relative w-full text-left rounded-lg overflow-hidden border transition-all ${
              isMyVote
                ? 'border-primary bg-primary/10'
                : 'border-border hover:border-primary/50 bg-background'
            } ${isExpired ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
          >
            {/* Progress bar background */}
            {(hasVoted || isExpired) && (
              <div
                className={`absolute inset-y-0 left-0 transition-all duration-500 ${isMyVote ? 'bg-primary/20' : 'bg-muted'}`}
                style={{ width: `${pct}%` }}
              />
            )}
            <div className="relative flex items-center justify-between px-3 py-2">
              <span className={`text-sm font-medium ${isMyVote ? 'text-primary' : 'text-foreground'}`}>
                {isMyVote && <span className="mr-1">✓</span>}
                {option}
              </span>
              {(hasVoted || isExpired) && (
                <span className="text-xs text-muted-foreground font-semibold">{pct}%</span>
              )}
            </div>
          </button>
        );
      })}
      <p className="text-xs text-muted-foreground pt-1">
        {current.total} {current.total === 1 ? 'vote' : 'votes'}
        {isExpired && ' · Poll ended'}
        {current.expiresAt && !isExpired && (
          <> · Ends {new Date(current.expiresAt).toLocaleDateString()}</>
        )}
      </p>
    </div>
  );
}
