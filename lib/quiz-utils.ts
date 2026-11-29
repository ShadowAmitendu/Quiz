import confetti from "canvas-confetti";
import type { PreparedOption, PreparedQuestion, RawQuestion } from "./quiz-types";

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const DISPLAY_KEYS = ["A", "B", "C", "D"];
const SCHOOL_PRIDE_COLORS = ["#18181b", "#2563eb", "#22c55e", "#f59e0b"];

export const FIRST_STREAK_MILESTONE = 5;
export const STREAK_MILESTONE_STEP = 10;

export const STREAK_MESSAGES = [
  "You're on fire! Keep it going!",
  "Unstoppable! {n} in a row!",
  "Absolute machine! {n} streak!",
  "Genius mode activated!",
  "Nobody can stop you now!",
  "You're built different! {n} streak!",
  "That brain is locked in!",
  "Legend status unlocked!",
  "Too good! {n} correct streak!",
  "You make this look easy!",
];

export function assetUrl(relativePath: string): string {
  const clean = relativePath.replace(/^\/+/, "");
  return `${BASE_PATH}/${clean}`;
}

export function shuffleArray<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function hasPositionalOption(options: readonly { text: string }[]): boolean {
  return options.some((o) => {
    const text = String(o.text).trim();
    return (
      /\bboth\b/i.test(text) ||
      (/\ball\b/i.test(text) && /\b(?:above|these|those|options|them)\b/i.test(text)) ||
      (/\bnone\b/i.test(text) && /\b(?:above|these|those|options|them)\b/i.test(text)) ||
      /\bneither\b/i.test(text) ||
      /\beither\b/i.test(text) ||
      /\b(?:options?\s+)?[a-d]\s*(?:and|or|&|\/)\s*[a-d]\b/i.test(text) ||
      /\b(?:options?\s+)?\([a-d]\)\s*(?:and|or|&|\/)\s*\([a-d]\)\b/i.test(text) ||
      /\b(?:options?\s+)?[a-d]\s*,\s*[a-d]\s*(?:and|or|&)\s*[a-d]\b/i.test(text)
    );
  });
}

export function prepareQuestion(raw: RawQuestion): PreparedQuestion {
  const ordered = hasPositionalOption(raw.options)
    ? [...raw.options]
    : shuffleArray(raw.options);

  let correctDisplayKey = raw.answer;
  const shuffledOptions: PreparedOption[] = ordered.map((opt, idx) => {
    const displayKey = DISPLAY_KEYS[idx] ?? opt.key;
    if (opt.key === raw.answer) {
      correctDisplayKey = displayKey;
    }
    return {
      displayKey,
      originalKey: opt.key,
      text: opt.text,
    };
  });

  return {
    ...raw,
    shuffledOptions,
    correctDisplayKey,
  };
}

export interface TextSegment {
  type: "text" | "inline-code" | "code-block";
  value: string;
}

export function tokenizeQuizText(input?: string): TextSegment[] {
  if (!input) return [];
  const text = String(input);
  const pattern = /```(?:[a-zA-Z0-9]+)?\n([\s\S]+?)\n```|`([^`]+)`/g;
  const segments: TextSegment[] = [];
  let lastIdx = 0;

  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > lastIdx) {
      segments.push({ type: "text", value: text.slice(lastIdx, index) });
    }
    if (match[1] !== undefined) {
      segments.push({ type: "code-block", value: match[1] });
    } else if (match[2] !== undefined) {
      segments.push({ type: "inline-code", value: match[2] });
    }
    lastIdx = index + match[0].length;
  }

  if (lastIdx < text.length) {
    segments.push({ type: "text", value: text.slice(lastIdx) });
  }

  return segments;
}

export function formatDuration(totalSeconds: number): string {
  const secs = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return mins > 0 ? `${mins}m ${rem}s` : `${rem}s`;
}

function reducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function launchStreakConfetti(milestone: number): void {
  if (typeof window === "undefined") return;
  if (reducedMotion()) {
    confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 }, colors: SCHOOL_PRIDE_COLORS });
    return;
  }
  confetti({
    particleCount: milestone >= 15 ? 120 : 75,
    spread: 80,
    origin: { y: 0.6 },
    colors: SCHOOL_PRIDE_COLORS,
  });
}

export function launchResultsConfetti(pct: number, isHardcore: boolean): void {
  if (typeof window === "undefined" || reducedMotion()) return;
  if (isHardcore && pct < 100) return;

  if (pct === 100) {
    confetti({ particleCount: 120, spread: 95, origin: { y: 0.55 }, colors: SCHOOL_PRIDE_COLORS });
  } else if (pct >= 80) {
    confetti({ particleCount: 80, spread: 75, origin: { y: 0.6 }, colors: SCHOOL_PRIDE_COLORS });
  } else if (pct >= 50) {
    confetti({ particleCount: 45, spread: 65, origin: { y: 0.65 }, colors: SCHOOL_PRIDE_COLORS });
  }
}
