"use client";

import React, { useEffect, useState } from "react";
import { Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  buildLeaderboardFilter,
  containsProfanity,
  DREAMLO_PRIVATE_KEY,
  DREAMLO_PUBLIC_KEY,
  fetchLeaderboard,
  submitLeaderboardEntry,
} from "@/lib/leaderboard";
import type { LeaderboardEntry } from "@/lib/quiz-types";
import { formatDuration } from "@/lib/quiz-utils";
import { cn } from "@/lib/utils";

interface LeaderboardCardProps {
  folder: string;
  file: string;
  modeKey: string;
  subtitle: string;
  allowSubmit?: boolean;
  scorePct?: number;
  elapsedSeconds?: number;
  onToast?: (msg: string) => void;
}

const USERNAME_KEY = "quiz_leaderboard_username";

export function LeaderboardCard({
  folder,
  file,
  modeKey,
  subtitle,
  allowSubmit = false,
  scorePct = 0,
  elapsedSeconds = 0,
  onToast,
}: LeaderboardCardProps) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [username, setUsername] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const filterText = buildLeaderboardFilter(folder, file, modeKey);

  const loadScores = async () => {
    if (!DREAMLO_PUBLIC_KEY) return;
    setLoading(true);
    setError("");
    try {
      const list = await fetchLeaderboard(filterText);
      setEntries(list);
    } catch {
      setError("Failed to load leaderboard rankings.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setSubmitted(false);
    const saved = typeof window !== "undefined" ? localStorage.getItem(USERNAME_KEY) ?? "" : "";
    setUsername(saved);
    void loadScores();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterText]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!DREAMLO_PRIVATE_KEY || submitted || submitting) return;

    const sanitized = username.trim().replace(/[^a-zA-Z0-9_]/g, "").slice(0, 15);
    if (!sanitized) {
      onToast?.("Enter a username (letters, numbers, and underscores only).");
      return;
    }
    if (containsProfanity(sanitized)) {
      onToast?.("Please choose a clean username.");
      return;
    }

    localStorage.setItem(USERNAME_KEY, sanitized);
    setSubmitting(true);
    try {
      await submitLeaderboardEntry({
        username: sanitized,
        score: scorePct,
        seconds: elapsedSeconds,
        filterText,
      });
      setSubmitted(true);
      setTimeout(() => {
        void loadScores();
      }, 900);
    } catch {
      onToast?.("Failed to submit score to global leaderboard.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-muted-foreground" />
          <CardTitle className="text-base">Global Leaderboard</CardTitle>
        </div>
        <CardDescription>{subtitle}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {allowSubmit && DREAMLO_PRIVATE_KEY && !submitted && (
          <form onSubmit={handleSubmit} className="flex gap-2">
            <Input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username..."
              maxLength={15}
            />
            <Button type="submit" disabled={submitting}>
              {submitting ? "Saving..." : "Submit"}
            </Button>
          </form>
        )}

        {submitted && (
          <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
            Score submitted to leaderboard.
          </p>
        )}

        {loading && <p className="py-4 text-center text-xs text-muted-foreground">Loading scores...</p>}
        {error && <p className="py-2 text-xs text-destructive">{error}</p>}

        {!loading && !error && entries.length === 0 && (
          <p className="py-4 text-center text-xs text-muted-foreground">
            No scores recorded yet for this topic &amp; mode.
          </p>
        )}

        {!loading && entries.length > 0 && (
          <div className="divide-y rounded-md border">
            {entries.map((entry, idx) => (
              <div
                key={`${entry.name}-${idx}`}
                className={cn(
                  "flex items-center justify-between px-3 py-2 text-sm",
                  idx === 0 && "bg-muted/40 font-medium"
                )}
              >
                <div className="flex items-center gap-3 truncate">
                  <span className="w-6 font-mono text-xs text-muted-foreground">#{idx + 1}</span>
                  <span className="truncate">{entry.name}</span>
                </div>
                <div className="flex items-center gap-3 font-mono text-xs">
                  <span className="font-semibold text-foreground">{entry.score}%</span>
                  {entry.seconds > 0 && (
                    <span className="text-muted-foreground">{formatDuration(entry.seconds)}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
