// The wizBRAIN plan ("My plan" tab): types shared by the server and the web app.
import type { Theme } from "./themes.js";

/** How a theme is doing: gap = not solid yet, leaky = known but dropped in tests, new = not enough answers yet. */
export const THEME_LABELS = ["gap", "leaky", "building", "strength", "new"] as const;
export type ThemeLabel = (typeof THEME_LABELS)[number];
export const LABEL_NAMES: Record<ThemeLabel, string> = {
  gap: "Gaps to fix",
  leaky: "Leaky: you know it, but drop points in tests",
  building: "Getting there",
  strength: "Strengths",
  new: "Not enough answers yet",
};

/** The five sessions of a cycle, always in this order. "review" replaces the gap sessions in the last week. */
export const PLAN_KINDS = ["gap", "sprint", "push", "checkin", "review"] as const;
export type PlanKind = (typeof PLAN_KINDS)[number];
export const SLOTS = [1, 2, 3, 4, 5] as const;
export type Slot = (typeof SLOTS)[number];

/** Stored in the settings of a quiz started from the plan. */
export interface PlanTag {
  cycle: number;
  slot: Slot;
  kind: PlanKind;
  theme?: Theme;
  /** Questions to get right, out of all in the quiz. */
  target: number;
  /** Middle push: nudge after 2½ minutes on one question. */
  flagRule?: boolean;
}

export interface ThemeStat {
  theme: Theme;
  name: string;
  /** Recent answers right, 0–100 (newer answers count more); null = never tried. */
  acc: number | null;
  answers: number;
  label: ThemeLabel;
  /** A strength she hasn't tried the harder questions of yet. */
  stretch: boolean;
  /** How many questions of this theme a wizBRAIN paper has, on average since 2019. */
  perPaper: number;
  /** One short reason for the label. */
  why: string;
  /** Change in points since yesterday's map and since the last check-in (null = no earlier map). */
  dayChange: number | null;
  weekChange: number | null;
  /** Dropped at two check-ins in a row. */
  regression: boolean;
}

export interface PlanSessionInfo {
  slot: Slot;
  kind: PlanKind;
  title: string;
  theme: Theme | null;
  themeName: string | null;
  why: string;
  aim: string;
  steps: string[];
  questions: number;
  target: number;
  minutes: number;
}

export interface PlanSlotState {
  slot: Slot;
  kind: PlanKind;
  title: string;
  done: boolean;
  /** Right out of all, when done. */
  result: string | null;
}

export interface PlanPaper {
  /** This week's recommended paper; null = all papers done. */
  year: number | null;
  why: string;
  /** Done this week (Monday to Sunday). */
  done: { year: number; score: number; sessionId: number } | null;
  /** Papers kept back for the weekly mock (never used in the sessions). */
  reserved: number[];
}

export interface PlanCheckin {
  day: string;
  sessionId: number;
  right: number;
  of: number;
}

export interface PlanHabits {
  /** Monday of the week. */
  week: string;
  answers: number;
  /** Shares 0–100, or null when there weren't enough answers that week. */
  warmUp: number | null;
  traps: number | null;
  stalls: number | null;
  blanks: number | null;
}

export interface PlanView {
  profileId: number;
  nickname: string;
  today: string;
  contest: { date: string; daysLeft: number; phase: string };
  taper: boolean;
  cycle: number;
  slots: PlanSlotState[];
  /** The next session; null when the plan is done for today. */
  next: PlanSessionInfo | null;
  /** A plan session that is started but not finished. */
  open: { sessionId: number; title: string } | null;
  doneToday: number;
  limitToday: number;
  /** Sessions finished this calendar week (goal 5). */
  thisWeek: number;
  paper: PlanPaper;
  themes: ThemeStat[];
  since: { up: Theme[]; down: Theme[]; yesterday: string | null };
  regressions: Theme[];
  checkins: PlanCheckin[];
  habits: PlanHabits[];
  estimate: { low: number; mid: number; high: number; answers: number } | null;
  lastPaper: { year: number; score: number } | null;
  average: { year: number; value: number; group: string } | null;
  /** The last plan session just finished: offer the "spot the trap" wrap-up. */
  wrapUp: { sessionId: number; theme: Theme | null } | null;
}

export interface TrapQuestion {
  questionId: string;
  label: string;
  imageUrl: string;
  answer: string;
  trap: string;
  trapPct: number;
  rightPct: number;
}
