// The new "Today" experience (wizBRAIN): one daily mission, mistakes, Boosts and rewards.
import type { Theme } from "./themes.js";

export type MissionKind = "boost" | "session" | "paper" | "mistakes";

export interface MissionStep {
  kind: MissionKind;
  title: string;
  detail: string;
  minutes: number;
  done: boolean;
  theme?: Theme;
  paperYear?: number;
}

export interface BoostCard {
  theme: Theme;
  name: string;
  title: string;
  /** Questions of this theme in an average paper, and her wrong or skipped ones waiting in Mistakes. */
  perPaper: number;
  mistakes: number;
  /** Best quick-check result, e.g. "3/3"; null = not done yet. */
  best: string | null;
  lastDone: string | null;
  /** The plan thinks this theme needs it now. */
  suggested: boolean;
}

export interface QuestView {
  nickname: string;
  today: string;
  /** 0 = Sunday … 6 = Saturday. */
  weekday: number;
  contest: { date: string; daysLeft: number; phase: string };
  mission: {
    steps: MissionStep[];
    complete: boolean;
    /** A rest day (Sunday with the week's sessions done). */
    rest: boolean;
    /** Something extra once the mission is done. */
    bonus: MissionStep | null;
  };
  /** A started plan quiz or paper to carry on. */
  open: { sessionId: number; title: string } | null;
  streak: { days: number; best: number; freezeUsed: boolean };
  level: { level: number; name: string; stars: number; from: number; to: number };
  week: { sessions: number; goal: number; paper: boolean };
  boosts: BoostCard[];
  mistakes: number;
}

export interface MistakeItem {
  questionId: string;
  year: number;
  number: number;
  theme: Theme;
  themeName: string;
  imageUrl: string;
  /** Her answer the last time; null = left blank. */
  choice: string | null;
  answeredAt: number;
}

export const LEVEL_NAMES = ["Rookie", "Explorer", "Puzzler", "Solver", "Strategist", "Ace", "Mastermind", "Legend"] as const;

/** Stars needed to reach each level: 0, 40, 120, 240, 400, 600, 840, 1120. */
export const levelStart = (n: number) => 20 * (n - 1) * n;

export function levelOf(stars: number): { level: number; name: string; from: number; to: number } {
  let level = 1;
  while (level < LEVEL_NAMES.length && stars >= levelStart(level + 1)) level++;
  const to = level < LEVEL_NAMES.length ? levelStart(level + 1) : levelStart(level) + 400;
  return { level, name: LEVEL_NAMES[level - 1]!, from: levelStart(level), to };
}
