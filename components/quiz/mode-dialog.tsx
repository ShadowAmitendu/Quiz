"use client";

import React, { useState } from "react";
import { BookOpen, PlayCircle, ShieldAlert, Skull, Timer } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import type { SavedQuizProgress } from "@/lib/quiz-types";
import { cn } from "@/lib/utils";

interface ModeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  topicLabel: string;
  totalQuestions: number;
  savedProgress: SavedQuizProgress | null;
  onResume: (saved: SavedQuizProgress) => void;
  onStart: (limit: number, timerSeconds: number, hardcore: boolean) => void;
  onToast: (msg: string) => void;
}

const PRESET_LIMITS = [10, 25, 50, 100];
const TIME_OPTIONS = [15, 30, 60];

export function ModeDialog({
  open,
  onOpenChange,
  topicLabel,
  totalQuestions,
  savedProgress,
  onResume,
  onStart,
  onToast,
}: ModeDialogProps) {
  const [limitChoice, setLimitChoice] = useState<string>("all");
  const [customLimit, setCustomLimit] = useState<string>("");
  const [timedSeconds, setTimedSeconds] = useState<number>(30);

  const resolveLimit = (): number | null => {
    if (limitChoice === "all") return totalQuestions;
    if (limitChoice === "custom") {
      const val = Number.parseInt(customLimit, 10);
      if (Number.isNaN(val) || val < 1) {
        onToast("Please enter a valid number of questions (minimum 1).");
        return null;
      }
      if (val > totalQuestions) {
        onToast(`Capping quiz at ${totalQuestions} questions.`);
        return totalQuestions;
      }
      return val;
    }
    return Number.parseInt(limitChoice, 10);
  };

  const handleLaunch = (seconds: number, hardcore = false) => {
    const limit = resolveLimit();
    if (limit === null) return;
    onStart(limit, seconds, hardcore);
  };

  const savedModeName = savedProgress
    ? savedProgress.mode === "hardcore"
      ? "Hardcore"
      : savedProgress.mode === "timed"
        ? `Timed (${savedProgress.timerSeconds}s)`
        : "Practice"
    : "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Quiz Settings</DialogTitle>
          <DialogDescription>{topicLabel}</DialogDescription>
        </DialogHeader>

        {savedProgress && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/50 p-3">
              <div className="flex items-center gap-3">
                <PlayCircle className="h-5 w-5 shrink-0 text-primary" />
                <div>
                  <p className="text-sm font-medium leading-none">Resume Saved Progress</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {savedModeName} · Q{savedProgress.current + 1}/{savedProgress.questions.length} · Score:{" "}
                    {savedProgress.correct}/{savedProgress.correct + savedProgress.wrong}
                  </p>
                </div>
              </div>
              <Button size="sm" onClick={() => onResume(savedProgress)}>
                Resume
              </Button>
            </div>
            <div className="relative flex items-center py-1">
              <Separator className="flex-1" />
              <span className="px-2 text-xs text-muted-foreground">or start fresh</span>
              <Separator className="flex-1" />
            </div>
          </div>
        )}

        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Number of Questions
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant={limitChoice === "all" ? "default" : "outline"}
              onClick={() => setLimitChoice("all")}
            >
              All ({totalQuestions})
            </Button>
            {PRESET_LIMITS.filter((n) => n < totalQuestions).map((n) => (
              <Button
                key={n}
                type="button"
                size="sm"
                variant={limitChoice === String(n) ? "default" : "outline"}
                onClick={() => setLimitChoice(String(n))}
              >
                {n}
              </Button>
            ))}
            <Button
              type="button"
              size="sm"
              variant={limitChoice === "custom" ? "default" : "outline"}
              onClick={() => setLimitChoice("custom")}
            >
              Custom
            </Button>
          </div>

          {limitChoice === "custom" && (
            <div className="flex items-center gap-2 pt-1">
              <Input
                type="number"
                min={1}
                max={totalQuestions}
                value={customLimit}
                onChange={(e) => setCustomLimit(e.target.value)}
                placeholder="Enter question count..."
                className="max-w-48"
                autoFocus
              />
              <span className="text-xs text-muted-foreground">Max: {totalQuestions}</span>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Choose Mode
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => handleLaunch(0, false)}
              className="flex flex-col items-start gap-1.5 rounded-md border bg-card p-3.5 text-left transition-colors hover:bg-accent cursor-pointer"
            >
              <BookOpen className="h-4 w-4 text-primary" />
              <span className="text-sm font-semibold">Practice</span>
              <span className="text-xs text-muted-foreground">No timer. Learn at your pace.</span>
            </button>

            <div
              role="button"
              tabIndex={0}
              onClick={() => handleLaunch(timedSeconds, false)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleLaunch(timedSeconds, false);
                }
              }}
              className="flex flex-col items-start gap-1.5 rounded-md border bg-card p-3.5 text-left transition-colors hover:bg-accent cursor-pointer"
            >
              <Timer className="h-4 w-4 text-primary" />
              <span className="text-sm font-semibold">Timed</span>
              <span className="text-xs text-muted-foreground">{timedSeconds}s per question.</span>
              <div className="mt-1 flex gap-1">
                {TIME_OPTIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setTimedSeconds(sec);
                    }}
                    className={cn(
                      "rounded border px-1.5 py-0.5 font-mono text-[11px] cursor-pointer",
                      timedSeconds === sec
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input bg-background text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleLaunch(15, true)}
              className="flex flex-col items-start gap-1.5 rounded-md border border-destructive/40 bg-card p-3.5 text-left transition-colors hover:bg-destructive/10 cursor-pointer"
            >
              <Skull className="h-4 w-4 text-destructive" />
              <span className="text-sm font-semibold text-destructive">Hardcore</span>
              <span className="text-xs text-muted-foreground">15s limit. 1 wrong = fail.</span>
            </button>
          </div>
        </div>

        <Alert variant="warning" className="py-2.5">
          <ShieldAlert className="h-4 w-4" />
          <AlertDescription className="text-xs">
            Focus lock active during quizzes: clicking outside or leaving the quiz automatically submits your attempt.
          </AlertDescription>
        </Alert>
      </DialogContent>
    </Dialog>
  );
}
