export interface TopicEntry {
  label: string;
  file: string;
}

export interface SubjectEntry {
  subject: string;
  folder: string;
  files: TopicEntry[];
}

export interface QuestionOption {
  key: string;
  text: string;
}

export interface RawQuestion {
  id?: number | string;
  subject?: string;
  topic?: string;
  difficulty?: string;
  question: string;
  options: QuestionOption[];
  answer: string;
  reason?: string;
}

export interface PreparedOption {
  displayKey: string;
  originalKey: string;
  text: string;
}

export interface PreparedQuestion extends RawQuestion {
  shuffledOptions: PreparedOption[];
  correctDisplayKey: string;
}

export type QuizMode = "practice" | "timed" | "hardcore";

export interface SavedQuizProgress {
  mode: QuizMode;
  timerSeconds: number;
  questions: PreparedQuestion[];
  current: number;
  correct: number;
  wrong: number;
  streak: number;
  consecutiveWrong: number;
  nextStreakCelebrationAt: number;
  elapsedTime: number;
  checked: boolean;
  selected: string | null;
  isGameOver: boolean;
  timestamp: number;
}

export interface LeaderboardEntry {
  name: string;
  score: number;
  seconds: number;
  text: string;
}

export type ScreenName = "home" | "topics" | "quiz" | "results" | "leaderboard";
