"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronRight,
  Clock,
  Database,
  Flame,
  FlaskConical,
  Globe,
  Medal,
  Monitor,
  Moon,
  RadioTower,
  RotateCcw,
  Ruler,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Skull,
  Sparkles,
  Sun,
  Trophy,
  XCircle,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  PreparedQuestion,
  RawQuestion,
  SavedQuizProgress,
  ScreenName,
  SubjectEntry,
  TopicEntry,
} from "@/lib/quiz-types";
import {
  assetUrl,
  FIRST_STREAK_MILESTONE,
  formatDuration,
  launchResultsConfetti,
  launchStreakConfetti,
  prepareQuestion,
  shuffleArray,
  STREAK_MESSAGES,
  STREAK_MILESTONE_STEP,
} from "@/lib/quiz-utils";
import { cn } from "@/lib/utils";
import { FormattedText } from "./formatted-text";
import { LeaderboardCard } from "./leaderboard-panel";
import { ModeDialog } from "./mode-dialog";

const SUBJECT_ICONS = [
  Monitor,
  Database,
  Globe,
  Ruler,
  FlaskConical,
  BarChart3,
  Settings,
  Calculator,
  ShieldCheck,
  RadioTower,
];

const THEME_KEY = "quiz-theme";
const DB_VERSION = "2";

export function QuizApp() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [screen, setScreen] = useState<ScreenName>("home");
  const [manifest, setManifest] = useState<SubjectEntry[]>([]);
  const [manifestLoading, setManifestLoading] = useState(true);
  const [manifestError, setManifestError] = useState<string>("");

  const [activeSubject, setActiveSubject] = useState<SubjectEntry | null>(null);
  const [activeTopic, setActiveTopic] = useState<TopicEntry | null>(null);

  // Mode modal state
  const [modeOpen, setModeOpen] = useState(false);
  const [pendingRawQuestions, setPendingRawQuestions] = useState<RawQuestion[] | null>(null);
  const [savedForModal, setSavedForModal] = useState<SavedQuizProgress | null>(null);

  // Active quiz state
  const [questions, setQuestions] = useState<PreparedQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [consecutiveWrong, setConsecutiveWrong] = useState(0);
  const [nextMilestone, setNextMilestone] = useState(FIRST_STREAK_MILESTONE);

  const [timerMode, setTimerMode] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(30);
  const [timerRemaining, setTimerRemaining] = useState(30);
  const [hardcoreMode, setHardcoreMode] = useState(false);
  const [isGameOver, setIsGameOver] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [autoSubmitReason, setAutoSubmitReason] = useState<string>("");

  // Leaderboard explorer state
  const [expSubjectFolder, setExpSubjectFolder] = useState<string>("");
  const [expTopicFile, setExpTopicFile] = useState<string>("");
  const [expModeKey, setExpModeKey] = useState<string>("timed-30");

  // Toast
  const [toastMsg, setToastMsg] = useState<string>("");
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Mutable refs for timers & focus proctoring
  const quizStartTimeRef = useRef<number>(0);
  const timerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoSubmittedRef = useRef<boolean>(false);
  const quizSurfaceRef = useRef<HTMLDivElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(""), 3200);
  }, []);

  // Theme initialization
  useEffect(() => {
    const stored = localStorage.getItem(THEME_KEY);
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const initial: "light" | "dark" =
      stored === "light" || stored === "dark" ? stored : prefersDark ? "dark" : "light";
    setTheme(initial);
    document.documentElement.classList.toggle("dark", initial === "dark");

    // Clear legacy quiz progress if DB version changed
    if (localStorage.getItem("db_version") !== DB_VERSION) {
      Object.keys(localStorage).forEach((k) => {
        if (k.startsWith("quiz_progress_")) localStorage.removeItem(k);
      });
      localStorage.setItem("db_version", DB_VERSION);
    }
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    localStorage.setItem(THEME_KEY, next);
  };

  // Load manifest.json
  useEffect(() => {
    let cancelled = false;
    async function loadManifest() {
      setManifestLoading(true);
      setManifestError("");
      try {
        const res = await fetch(`${assetUrl("quiz/manifest.json")}?_=${Date.now()}`);
        if (!res.ok) throw new Error(`manifest.json returned ${res.status}`);
        const data: SubjectEntry[] = await res.json();
        if (cancelled) return;
        setManifest(data);
        if (data.length > 0) {
          setExpSubjectFolder(data[0].folder);
          if (data[0].files.length > 0) setExpTopicFile(data[0].files[0].file);
        }
      } catch (err) {
        if (!cancelled) {
          setManifestError(err instanceof Error ? err.message : "Could not load manifest.json");
        }
      } finally {
        if (!cancelled) setManifestLoading(false);
      }
    }
    void loadManifest();
    return () => {
      cancelled = true;
    };
  }, []);

  const stopTimer = useCallback(() => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
  }, []);

  const getSaveKey = (subject: SubjectEntry | null, topic: TopicEntry | null) =>
    subject && topic ? `quiz_progress_${subject.folder}_${topic.file}` : null;

  const clearSavedProgress = useCallback(() => {
    const key = getSaveKey(activeSubject, activeTopic);
    if (key) localStorage.removeItem(key);
  }, [activeSubject, activeTopic]);

  const finishQuiz = useCallback(
    (reason = "", finalCorrect?: number, finalWrong?: number) => {
      stopTimer();
      clearSavedProgress();
      const elapsed = Math.max(0, Math.round((Date.now() - quizStartTimeRef.current) / 1000));
      setElapsedSeconds(elapsed);
      setAutoSubmitReason(reason);
      setScreen("results");

      const c = finalCorrect ?? correctCount;
      const total = questions.length || 1;
      const pct = Math.round((c / total) * 100);
      if (!reason && (finalWrong ?? wrongCount) >= 0) {
        launchResultsConfetti(pct, hardcoreMode);
      }
    },
    [clearSavedProgress, correctCount, hardcoreMode, questions.length, stopTimer, wrongCount]
  );

  // Auto-save progress while in active quiz
  useEffect(() => {
    if (screen !== "quiz" || isGameOver || autoSubmittedRef.current) return;
    const key = getSaveKey(activeSubject, activeTopic);
    if (!key || !questions.length) return;

    const payload: SavedQuizProgress = {
      mode: hardcoreMode ? "hardcore" : timerMode ? "timed" : "practice",
      timerSeconds,
      questions,
      current: currentIdx,
      correct: correctCount,
      wrong: wrongCount,
      streak,
      consecutiveWrong,
      nextStreakCelebrationAt: nextMilestone,
      elapsedTime: Math.round((Date.now() - quizStartTimeRef.current) / 1000),
      checked,
      selected: selectedKey,
      isGameOver,
      timestamp: Date.now(),
    };
    localStorage.setItem(key, JSON.stringify(payload));
  }, [
    activeSubject,
    activeTopic,
    checked,
    consecutiveWrong,
    correctCount,
    currentIdx,
    hardcoreMode,
    isGameOver,
    nextMilestone,
    questions,
    screen,
    selectedKey,
    streak,
    timerMode,
    timerSeconds,
    wrongCount,
  ]);

  // Proctoring: clicking outside quiz card / leaving browser window / switching tabs submits automatically
  useEffect(() => {
    if (screen !== "quiz") return;

    autoSubmittedRef.current = false;
    let armed = false;
    const armTimer = setTimeout(() => {
      armed = true;
    }, 250);

    const triggerAutoSubmit = (reason: string) => {
      if (!armed || autoSubmittedRef.current) return;
      autoSubmittedRef.current = true;
      finishQuiz(reason);
    };

    const handleWindowBlur = () => {
      triggerAutoSubmit("Auto-submitted: focus left the quiz window.");
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        triggerAutoSubmit("Auto-submitted: switched browser tab or minimized window.");
      }
    };

    const handlePointerDownOutside = (event: PointerEvent) => {
      const surface = quizSurfaceRef.current;
      if (!surface) return;
      if (!surface.contains(event.target as Node)) {
        triggerAutoSubmit("Auto-submitted: clicked outside the quiz area.");
      }
    };

    window.addEventListener("blur", handleWindowBlur);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    document.addEventListener("pointerdown", handlePointerDownOutside, true);

    return () => {
      clearTimeout(armTimer);
      window.removeEventListener("blur", handleWindowBlur);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      document.removeEventListener("pointerdown", handlePointerDownOutside, true);
    };
  }, [finishQuiz, screen]);

  const handleTimerTimeout = useCallback(() => {
    stopTimer();
    if (checked) return;

    const nextWrong = wrongCount + 1;
    const nextConsecWrong = consecutiveWrong + 1;

    setChecked(true);
    setWrongCount(nextWrong);
    setConsecutiveWrong(nextConsecWrong);
    if (nextConsecWrong >= 2 || hardcoreMode) {
      setStreak(0);
      setConsecutiveWrong(0);
      setNextMilestone(FIRST_STREAK_MILESTONE);
    }
    if (hardcoreMode) {
      setIsGameOver(true);
    }
  }, [checked, consecutiveWrong, hardcoreMode, stopTimer, wrongCount]);

  // Per-question countdown timer
  useEffect(() => {
    if (screen !== "quiz" || !timerMode || checked || isGameOver) {
      stopTimer();
      return;
    }

    setTimerRemaining(timerSeconds);
    timerIntervalRef.current = setInterval(() => {
      setTimerRemaining((prev) => {
        const next = Math.max(0, Number((prev - 0.1).toFixed(1)));
        if (next <= 0) {
          queueMicrotask(() => handleTimerTimeout());
        }
        return next;
      });
    }, 100);

    return () => stopTimer();
  }, [checked, currentIdx, handleTimerTimeout, isGameOver, screen, stopTimer, timerMode, timerSeconds]);

  const openTopic = async (topic: TopicEntry) => {
    if (!activeSubject) return;
    setActiveTopic(topic);
    const path = assetUrl(`quiz/${activeSubject.folder}/${topic.file}`);
    try {
      const res = await fetch(`${path}?_=${Date.now()}`);
      if (!res.ok) throw new Error(`${topic.file} returned ${res.status}`);
      const data: RawQuestion[] = await res.json();
      if (!Array.isArray(data) || data.length === 0) {
        throw new Error("Question file is empty or invalid.");
      }

      const saveKey = getSaveKey(activeSubject, topic);
      let parsedSave: SavedQuizProgress | null = null;
      if (saveKey) {
        const raw = localStorage.getItem(saveKey);
        if (raw) {
          try {
            const p = JSON.parse(raw) as SavedQuizProgress;
            if (p && Array.isArray(p.questions) && p.questions.length > 0 && !p.isGameOver) {
              parsedSave = p;
            }
          } catch {
            parsedSave = null;
          }
        }
      }

      setPendingRawQuestions(data);
      setSavedForModal(parsedSave);
      setModeOpen(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not load topic.");
    }
  };

  const startFreshQuiz = (limit: number, seconds: number, hardcore: boolean) => {
    if (!pendingRawQuestions) return;
    let pool = shuffleArray(pendingRawQuestions);
    if (limit > 0 && limit < pool.length) {
      pool = pool.slice(0, limit);
    }
    const prepared = pool.map(prepareQuestion);

    autoSubmittedRef.current = false;
    setModeOpen(false);
    setQuestions(prepared);
    setCurrentIdx(0);
    setSelectedKey(null);
    setChecked(false);
    setCorrectCount(0);
    setWrongCount(0);
    setStreak(0);
    setConsecutiveWrong(0);
    setNextMilestone(FIRST_STREAK_MILESTONE);
    setHardcoreMode(hardcore);
    setTimerMode(seconds > 0 || hardcore);
    setTimerSeconds(seconds);
    setTimerRemaining(seconds);
    setIsGameOver(false);
    setAutoSubmitReason("");
    quizStartTimeRef.current = Date.now();
    setPendingRawQuestions(null);
    setScreen("quiz");
  };

  const handleResumeQuiz = (saved: SavedQuizProgress) => {
    autoSubmittedRef.current = false;
    setModeOpen(false);
    setQuestions(saved.questions);
    setCurrentIdx(saved.current);
    setSelectedKey(saved.selected);
    setChecked(saved.checked);
    setCorrectCount(saved.correct);
    setWrongCount(saved.wrong);
    setStreak(saved.streak);
    setConsecutiveWrong(saved.consecutiveWrong);
    setNextMilestone(saved.nextStreakCelebrationAt || FIRST_STREAK_MILESTONE);

    if (saved.mode === "hardcore") {
      setHardcoreMode(true);
      setTimerMode(true);
      setTimerSeconds(saved.timerSeconds || 15);
      setTimerRemaining(saved.timerSeconds || 15);
    } else if (saved.mode === "timed") {
      setHardcoreMode(false);
      setTimerMode(true);
      setTimerSeconds(saved.timerSeconds || 30);
      setTimerRemaining(saved.timerSeconds || 30);
    } else {
      setHardcoreMode(false);
      setTimerMode(false);
      setTimerSeconds(0);
    }

    setIsGameOver(saved.isGameOver || false);
    setAutoSubmitReason("");
    quizStartTimeRef.current = Date.now() - (saved.elapsedTime || 0) * 1000;
    setPendingRawQuestions(null);
    setScreen("quiz");
  };

  const selectOption = useCallback(
    (displayKey: string) => {
      if (checked || !questions[currentIdx]) return;
      stopTimer();
      const q = questions[currentIdx];
      const isRight = displayKey === q.correctDisplayKey;

      setSelectedKey(displayKey);
      setChecked(true);

      if (isRight) {
        const nextStreak = streak + 1;
        setCorrectCount((c) => c + 1);
        setStreak(nextStreak);
        setConsecutiveWrong(0);
        if (nextStreak >= nextMilestone) {
          launchStreakConfetti(nextMilestone);
          if (nextMilestone !== FIRST_STREAK_MILESTONE) {
            const msg = STREAK_MESSAGES[Math.floor(Math.random() * STREAK_MESSAGES.length)];
            showToast(msg.replace("{n}", String(nextMilestone)));
          }
          setNextMilestone((m) => m + STREAK_MILESTONE_STEP);
        }
      } else {
        const nextConsecWrong = consecutiveWrong + 1;
        setWrongCount((w) => w + 1);
        setConsecutiveWrong(nextConsecWrong);
        if (nextConsecWrong >= 2) {
          setStreak(0);
          setConsecutiveWrong(0);
          setNextMilestone(FIRST_STREAK_MILESTONE);
        }
        if (hardcoreMode) {
          setIsGameOver(true);
          setStreak(0);
          setConsecutiveWrong(0);
          setNextMilestone(FIRST_STREAK_MILESTONE);
        }
      }
    },
    [
      checked,
      consecutiveWrong,
      currentIdx,
      hardcoreMode,
      nextMilestone,
      questions,
      showToast,
      stopTimer,
      streak,
    ]
  );

  const goNextQuestion = useCallback(() => {
    stopTimer();
    if (isGameOver || currentIdx >= questions.length - 1) {
      finishQuiz("");
      return;
    }
    setCurrentIdx((i) => i + 1);
    setSelectedKey(null);
    setChecked(false);
    setTimerRemaining(timerSeconds);
  }, [currentIdx, finishQuiz, isGameOver, questions.length, stopTimer, timerSeconds]);

  const skipQuestion = useCallback(() => {
    if (screen !== "quiz" || !questions.length) return;
    if (hardcoreMode) {
      showToast("No skipping allowed in Hardcore Mode.");
      return;
    }
    stopTimer();
    if (currentIdx >= questions.length - 1) {
      finishQuiz("");
      return;
    }
    setCurrentIdx((i) => i + 1);
    setSelectedKey(null);
    setChecked(false);
    setTimerRemaining(timerSeconds);
  }, [currentIdx, finishQuiz, hardcoreMode, questions.length, screen, showToast, stopTimer, timerSeconds]);

  // Keyboard shortcuts during active quiz
  useEffect(() => {
    if (screen !== "quiz") return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const q = questions[currentIdx];
      if (!q) return;

      if (!checked) {
        if (e.key >= "1" && e.key <= "4") {
          const opt = q.shuffledOptions[Number(e.key) - 1];
          if (opt) {
            e.preventDefault();
            selectOption(opt.displayKey);
          }
          return;
        }
        if (e.key.toLowerCase() === "s") {
          e.preventDefault();
          skipQuestion();
        }
      } else if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        goNextQuestion();
      }
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [checked, currentIdx, goNextQuestion, questions, screen, selectOption, skipQuestion]);

  const retryQuiz = () => {
    const reshuffled = shuffleArray(questions).map((q) => prepareQuestion(q));
    autoSubmittedRef.current = false;
    setQuestions(reshuffled);
    setCurrentIdx(0);
    setSelectedKey(null);
    setChecked(false);
    setCorrectCount(0);
    setWrongCount(0);
    setStreak(0);
    setConsecutiveWrong(0);
    setNextMilestone(FIRST_STREAK_MILESTONE);
    setIsGameOver(false);
    setAutoSubmitReason("");
    setTimerRemaining(timerSeconds);
    quizStartTimeRef.current = Date.now();
    setScreen("quiz");
  };

  const exitToTopics = () => {
    stopTimer();
    autoSubmittedRef.current = true;
    setScreen(activeSubject ? "topics" : "home");
  };

  const currentQuestion = questions[currentIdx];
  const progressPct = questions.length
    ? Math.round(((currentIdx + (checked ? 1 : 0)) / questions.length) * 100)
    : 0;
  const timerPct = timerSeconds > 0 ? Math.max(0, (timerRemaining / timerSeconds) * 100) : 0;

  const activeModeKey = hardcoreMode ? "hardcore" : timerMode ? `timed-${timerSeconds}` : "practice";
  const activeModeLabel = hardcoreMode
    ? "Hardcore"
    : timerMode
      ? `Timed (${timerSeconds}s)`
      : "Practice";

  const scorePct = questions.length ? Math.round((correctCount / questions.length) * 100) : 0;
  const unansweredCount = Math.max(0, questions.length - correctCount - wrongCount);

  const explorerSubject = useMemo(
    () => manifest.find((s) => s.folder === expSubjectFolder) ?? manifest[0] ?? null,
    [expSubjectFolder, manifest]
  );

  const explorerTopic = useMemo(
    () => explorerSubject?.files.find((f) => f.file === expTopicFile) ?? explorerSubject?.files[0] ?? null,
    [expTopicFile, explorerSubject]
  );

  const renderResultBadge = () => {
    if (hardcoreMode) {
      if (scorePct === 100) {
        return {
          icon: Trophy,
          label: "Hardcore Master",
          title: "Outstanding Victory!",
          subtitle: "You beat Hardcore Mode with a 100% score.",
          variant: "success" as const,
        };
      }
      return {
        icon: Skull,
        label: "Sudden Defeat",
        title: "Run Ended",
        subtitle: `Sudden death triggered after ${correctCount + wrongCount} answered question(s).`,
        variant: "destructive" as const,
      };
    }
    if (scorePct === 100) {
      return {
        icon: Trophy,
        label: "Perfect Score",
        title: "Outstanding!",
        subtitle: "Every single question answered correctly.",
        variant: "success" as const,
      };
    }
    if (scorePct >= 80) {
      return {
        icon: Award,
        label: "Excellent",
        title: "Great Job!",
        subtitle: "Strong mastery of this topic.",
        variant: "success" as const,
      };
    }
    if (scorePct >= 50) {
      return {
        icon: Medal,
        label: "Good Work",
        title: "Well Done!",
        subtitle: "Solid effort — keep practicing to push higher.",
        variant: "warning" as const,
      };
    }
    return {
      icon: Sparkles,
      label: "Keep Learning",
      title: "Keep Practicing",
      subtitle: "Review explanations and try another run.",
      variant: "secondary" as const,
    };
  };

  const resultMeta = renderResultBadge();
  const ResultIcon = resultMeta.icon;

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4">
          <button
            type="button"
            onClick={() => {
              if (screen !== "quiz") {
                setActiveSubject(null);
                setActiveTopic(null);
                setScreen("home");
              }
            }}
            className={cn(
              "flex items-center gap-2 text-sm font-semibold tracking-tight",
              screen === "quiz" ? "cursor-default" : "cursor-pointer"
            )}
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md border bg-secondary">
              <BookOpen className="h-4 w-4" />
            </span>
            <span>MCQ Quiz</span>
          </button>

          {screen !== "quiz" && (
            <div className="flex items-center gap-2">
              <Button
                variant={screen === "leaderboard" ? "secondary" : "outline"}
                size="sm"
                onClick={() => setScreen("leaderboard")}
              >
                <Trophy className="h-4 w-4" />
                <span className="hidden sm:inline">Leaderboards</span>
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={toggleTheme}
                aria-label="Toggle color theme"
                title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              >
                {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </Button>
            </div>
          )}

          {screen === "quiz" && (
            <Badge variant="outline" className="font-mono text-xs">
              <ShieldAlert className="h-3.5 w-3.5" />
              Focus Lock Active
            </Badge>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8">
        {/* SCREEN 1: HOME */}
        {screen === "home" && (
          <div className="space-y-6">
            <div className="space-y-2">
              <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                MCQ Practice
              </p>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                What are you studying today?
              </h1>
              <p className="text-sm text-muted-foreground">
                Select a subject below to browse modules and launch practice, timed, or hardcore sessions.
              </p>
            </div>

            {manifestLoading && (
              <p className="py-8 text-sm text-muted-foreground">Loading subjects...</p>
            )}

            {manifestError && (
              <Alert variant="destructive">
                <AlertTitle>Could not load manifest.json</AlertTitle>
                <AlertDescription>{manifestError}</AlertDescription>
              </Alert>
            )}

            {!manifestLoading && !manifestError && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {manifest.map((subj, i) => {
                  const Icon = SUBJECT_ICONS[i % SUBJECT_ICONS.length];
                  return (
                    <Card
                      key={subj.folder}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setActiveSubject(subj);
                        setScreen("topics");
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setActiveSubject(subj);
                          setScreen("topics");
                        }
                      }}
                      className="cursor-pointer transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <CardHeader className="flex flex-row items-start gap-3 space-y-0 p-4">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border bg-secondary">
                          <Icon className="h-4 w-4 text-foreground" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <CardTitle className="text-sm font-semibold leading-snug">
                            {subj.subject}
                          </CardTitle>
                          <CardDescription className="font-mono text-xs">
                            {subj.files.length} topic{subj.files.length === 1 ? "" : "s"}
                          </CardDescription>
                        </div>
                      </CardHeader>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* SCREEN 2: TOPICS */}
        {screen === "topics" && activeSubject && (
          <div className="space-y-6">
            <Button variant="ghost" size="sm" onClick={() => setScreen("home")} className="-ml-2">
              <ArrowLeft className="h-4 w-4" />
              Subjects
            </Button>

            <div className="space-y-1">
              <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                {activeSubject.subject}
              </p>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Choose a topic</h1>
            </div>

            <div className="divide-y rounded-lg border bg-card">
              {activeSubject.files.map((topic) => (
                <button
                  key={topic.file}
                  type="button"
                  onClick={() => void openTopic(topic)}
                  className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left transition-colors hover:bg-accent cursor-pointer first:rounded-t-lg last:rounded-b-lg"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{topic.label}</p>
                    <p className="truncate font-mono text-xs text-muted-foreground">{topic.file}</p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* SCREEN 3: ACTIVE QUIZ (FOCUS-LOCKED SURFACE) */}
        {screen === "quiz" && currentQuestion && (
          <div
            ref={quizSurfaceRef}
            data-quiz-surface="true"
            className="mx-auto max-w-2xl space-y-4 rounded-xl border bg-card p-4 shadow-xs sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button variant="ghost" size="sm" onClick={exitToTopics} className="-ml-2">
                <ArrowLeft className="h-4 w-4" />
                Topics
              </Button>

              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-xs">
                  {currentIdx + 1} / {questions.length}
                </Badge>
                <Badge
                  variant={streak > 0 ? "warning" : "secondary"}
                  className="font-mono text-xs"
                >
                  <Flame className="h-3.5 w-3.5" />
                  {streak}
                </Badge>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => finishQuiz("")}
                  className="h-7 px-2.5 text-xs"
                >
                  Submit
                </Button>
              </div>
            </div>

            <Progress value={progressPct} />

            {timerMode && (
              <div className="flex items-center gap-3">
                <Progress
                  value={timerPct}
                  className="h-1.5"
                  indicatorClassName={cn(
                    timerPct <= 20
                      ? "bg-destructive"
                      : timerPct <= 50
                        ? "bg-amber-500"
                        : "bg-primary"
                  )}
                />
                <span className="w-10 text-right font-mono text-xs font-medium">
                  {Math.ceil(timerRemaining)}s
                </span>
              </div>
            )}

            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-muted-foreground">
                  Question {currentIdx + 1}
                </span>
                {currentQuestion.difficulty && (
                  <Badge
                    variant={
                      currentQuestion.difficulty === "hard"
                        ? "destructive"
                        : currentQuestion.difficulty === "medium"
                          ? "warning"
                          : "success"
                    }
                    className="capitalize"
                  >
                    {currentQuestion.difficulty}
                  </Badge>
                )}
              </div>

              <div className="text-base font-medium leading-relaxed sm:text-lg">
                <FormattedText text={currentQuestion.question} />
              </div>

              <div className="space-y-2.5">
                {currentQuestion.shuffledOptions.map((opt) => {
                  const isCorrectOpt = opt.displayKey === currentQuestion.correctDisplayKey;
                  const isChosen = selectedKey === opt.displayKey;

                  let stateStyle =
                    "border-input bg-background hover:bg-accent hover:text-accent-foreground";
                  if (checked) {
                    if (isCorrectOpt) {
                      stateStyle =
                        "border-emerald-500 bg-emerald-500/10 text-foreground";
                    } else if (isChosen) {
                      stateStyle = "border-destructive bg-destructive/10 text-foreground";
                    } else {
                      stateStyle = "border-input bg-background opacity-60";
                    }
                  } else if (isChosen) {
                    stateStyle = "border-primary bg-accent";
                  }

                  return (
                    <button
                      key={opt.displayKey}
                      type="button"
                      disabled={checked}
                      onClick={() => selectOption(opt.displayKey)}
                      className={cn(
                        "flex w-full items-start gap-3 rounded-lg border px-3.5 py-3 text-left text-sm transition-colors cursor-pointer disabled:cursor-default",
                        stateStyle
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border font-mono text-xs font-semibold",
                          checked && isCorrectOpt
                            ? "border-emerald-600 bg-emerald-600 text-white"
                            : checked && isChosen && !isCorrectOpt
                              ? "border-destructive bg-destructive text-white"
                              : "border-border bg-secondary text-secondary-foreground"
                        )}
                      >
                        {opt.displayKey}
                      </span>
                      <span className="flex-1 leading-relaxed">
                        <FormattedText text={opt.text} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {checked && (
              <Alert
                variant={
                  selectedKey === currentQuestion.correctDisplayKey ? "success" : "destructive"
                }
              >
                {selectedKey === currentQuestion.correctDisplayKey ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <XCircle className="h-4 w-4" />
                )}
                <AlertTitle>
                  {selectedKey === currentQuestion.correctDisplayKey
                    ? "Correct"
                    : hardcoreMode
                      ? `Incorrect — Game Over (Answer: ${currentQuestion.correctDisplayKey})`
                      : selectedKey === null
                        ? `Time's Up (Answer: ${currentQuestion.correctDisplayKey})`
                        : `Incorrect — Correct Answer: ${currentQuestion.correctDisplayKey}`}
                </AlertTitle>
                {currentQuestion.reason && (
                  <AlertDescription className="mt-1">
                    <FormattedText text={currentQuestion.reason} />
                  </AlertDescription>
                )}
              </Alert>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <p className="font-mono text-[11px] text-muted-foreground">
                1-4 answer · S skip · Space next · Leaving submits
              </p>
              <div className="flex items-center gap-2">
                {!checked && !hardcoreMode && (
                  <Button variant="outline" size="sm" onClick={skipQuestion}>
                    Skip
                  </Button>
                )}
                {checked && (
                  <Button size="sm" onClick={goNextQuestion}>
                    {isGameOver || currentIdx >= questions.length - 1
                      ? "See Results"
                      : "Next Question"}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* SCREEN 4: RESULTS */}
        {screen === "results" && activeSubject && activeTopic && (
          <div className="mx-auto max-w-xl space-y-6">
            {autoSubmitReason && (
              <Alert variant="destructive">
                <ShieldAlert className="h-4 w-4" />
                <AlertTitle>Quiz Auto-Submitted</AlertTitle>
                <AlertDescription>{autoSubmitReason}</AlertDescription>
              </Alert>
            )}

            <Card>
              <CardHeader className="items-center text-center">
                <Badge variant={resultMeta.variant} className="mb-2">
                  <ResultIcon className="h-3.5 w-3.5" />
                  {resultMeta.label}
                </Badge>
                <div className="my-2 font-mono text-5xl font-bold tracking-tight">
                  {scorePct}%
                </div>
                <CardTitle className="text-xl">{resultMeta.title}</CardTitle>
                <CardDescription>
                  {correctCount} of {questions.length} correct · {resultMeta.subtitle}
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-5">
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div className="rounded-md border p-3 text-center">
                    <p className="font-mono text-lg font-semibold text-emerald-600 dark:text-emerald-400">
                      {correctCount}
                    </p>
                    <p className="text-xs text-muted-foreground">Correct</p>
                  </div>
                  <div className="rounded-md border p-3 text-center">
                    <p className="font-mono text-lg font-semibold text-destructive">
                      {wrongCount}
                    </p>
                    <p className="text-xs text-muted-foreground">Wrong</p>
                  </div>
                  <div className="rounded-md border p-3 text-center">
                    <p className="font-mono text-lg font-semibold">{unansweredCount}</p>
                    <p className="text-xs text-muted-foreground">Skipped</p>
                  </div>
                  <div className="rounded-md border p-3 text-center">
                    <p className="flex items-center justify-center gap-1 font-mono text-lg font-semibold">
                      <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                      {formatDuration(elapsedSeconds)}
                    </p>
                    <p className="text-xs text-muted-foreground">Time</p>
                  </div>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button variant="outline" className="flex-1" onClick={retryQuiz}>
                    <RotateCcw className="h-4 w-4" />
                    Retry Quiz
                  </Button>
                  <Button
                    className="flex-1"
                    onClick={() => {
                      setActiveSubject(null);
                      setActiveTopic(null);
                      setScreen("home");
                    }}
                  >
                    Choose Another
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>

            <LeaderboardCard
              folder={activeSubject.folder}
              file={activeTopic.file}
              modeKey={activeModeKey}
              subtitle={`${activeTopic.label} · ${activeModeLabel}`}
              allowSubmit
              scorePct={scorePct}
              elapsedSeconds={elapsedSeconds}
              onToast={showToast}
            />
          </div>
        )}

        {/* SCREEN 5: LEADERBOARD EXPLORER */}
        {screen === "leaderboard" && (
          <div className="space-y-6">
            <Button variant="ghost" size="sm" onClick={() => setScreen("home")} className="-ml-2">
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>

            <div className="space-y-1">
              <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                High Scores
              </p>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Leaderboard Explorer
              </h1>
            </div>

            <Card>
              <CardContent className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Subject</label>
                  <Select
                    value={explorerSubject?.folder ?? ""}
                    onValueChange={(val) => {
                      setExpSubjectFolder(val);
                      const nextSubj = manifest.find((s) => s.folder === val);
                      if (nextSubj?.files[0]) setExpTopicFile(nextSubj.files[0].file);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select subject" />
                    </SelectTrigger>
                    <SelectContent>
                      {manifest.map((s) => (
                        <SelectItem key={s.folder} value={s.folder}>
                          {s.subject}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Topic</label>
                  <Select value={explorerTopic?.file ?? ""} onValueChange={setExpTopicFile}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select topic" />
                    </SelectTrigger>
                    <SelectContent>
                      {(explorerSubject?.files ?? []).map((f) => (
                        <SelectItem key={f.file} value={f.file}>
                          {f.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Mode</label>
                  <Select value={expModeKey} onValueChange={setExpModeKey}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select mode" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="practice">Practice</SelectItem>
                      <SelectItem value="timed-15">Timed (15s)</SelectItem>
                      <SelectItem value="timed-30">Timed (30s)</SelectItem>
                      <SelectItem value="timed-60">Timed (60s)</SelectItem>
                      <SelectItem value="hardcore">Hardcore</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            {explorerSubject && explorerTopic && (
              <LeaderboardCard
                folder={explorerSubject.folder}
                file={explorerTopic.file}
                modeKey={expModeKey}
                subtitle={`${explorerTopic.label} · ${expModeKey}`}
              />
            )}
          </div>
        )}
      </main>

      <ModeDialog
        open={modeOpen}
        onOpenChange={setModeOpen}
        topicLabel={activeTopic?.label ?? "Topic"}
        totalQuestions={pendingRawQuestions?.length ?? 0}
        savedProgress={savedForModal}
        onResume={handleResumeQuiz}
        onStart={startFreshQuiz}
        onToast={showToast}
      />

      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 rounded-md border bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-md"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
