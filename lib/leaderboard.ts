import type { LeaderboardEntry } from "./quiz-types";

export const DREAMLO_PRIVATE_KEY = "DfFYOy4WcU6mpNyKxP3WJgNXwuVVqYBk6PbuJSXuYccQ";
export const DREAMLO_PUBLIC_KEY = "6a2598b58f40bb17b077cfd7";
const DREAMLO_BASE_URL = "http://dreamlo.com/lb";

const BLOCKED_WORDS = [
  "abort", "anal", "anus", "arse", "ass", "bastard", "bitch", "boob", "butt",
  "clitoris", "cock", "crap", "cunt", "damn", "dick", "dildo", "dyke", "fag",
  "faggot", "fuck", "goddamn", "hell", "homo", "jerk", "jizz", "labia", "muff",
  "nigger", "omg", "penis", "piss", "poop", "pussy", "queer", "rape", "semen",
  "sex", "shit", "slut", "spic", "suck", "tit", "turd", "twat", "vagina",
  "wank", "whore",
];

export function containsProfanity(input: string): boolean {
  const clean = input.toLowerCase().trim();
  return BLOCKED_WORDS.some((word) => new RegExp(`\\b${word}\\b`, "i").test(clean));
}

export function buildLeaderboardFilter(folder: string, file: string, modeKey: string): string {
  return `${folder}_${file}_${modeKey}`.replace(/\s+/g, "-");
}

function proxiedUrl(targetUrl: string): string {
  return `https://corsproxy.io/?url=${encodeURIComponent(targetUrl)}`;
}

export async function fetchLeaderboard(filterText: string): Promise<LeaderboardEntry[]> {
  if (!DREAMLO_PUBLIC_KEY) return [];
  const targetUrl = `${DREAMLO_BASE_URL}/${DREAMLO_PUBLIC_KEY}/json?_=${Date.now()}`;
  const res = await fetch(proxiedUrl(targetUrl));
  if (!res.ok) throw new Error(`HTTP ${res.status}`);

  const data = await res.json();
  const rawEntry = data?.dreamlo?.leaderboard?.entry;
  const rawList = Array.isArray(rawEntry) ? rawEntry : rawEntry ? [rawEntry] : [];

  return rawList
    .filter((entry) => entry?.text === filterText)
    .map((entry) => ({
      name: String(entry.name ?? "Anonymous"),
      score: Number.parseInt(String(entry.score ?? "0"), 10) || 0,
      seconds: Number.parseInt(String(entry.seconds ?? "0"), 10) || 0,
      text: String(entry.text ?? ""),
    }))
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.seconds - b.seconds))
    .slice(0, 10);
}

export async function submitLeaderboardEntry(params: {
  username: string;
  score: number;
  seconds: number;
  filterText: string;
}): Promise<void> {
  if (!DREAMLO_PRIVATE_KEY) throw new Error("Leaderboard private key is not configured.");
  const targetUrl = `${DREAMLO_BASE_URL}/${DREAMLO_PRIVATE_KEY}/add/${params.username}/${params.score}/${params.seconds}/${params.filterText}`;
  await fetch(proxiedUrl(targetUrl), { mode: "no-cors" });
}
