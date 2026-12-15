// The wizBRAIN plan: pure functions (theme map, which session comes next, habits, score estimate). Easy to test.
import { THEMES, THEME_KEYS, type Theme } from "../../shared/themes.js";
import type { PlanHabits, PlanKind, Slot, ThemeLabel, ThemeStat } from "../../shared/plan.js";
import type { Tier } from "../../shared/types.js";

/** One final answer to a wizBRAIN question in one quiz. */
export interface PlanAnswer {
  questionId: string;
  year: number;
  number: number;
  tier: Tier;
  difficulty: number;
  theme: Theme;
  correct: boolean;
  blank: boolean;
  /** The wrong answer most pupils picked (null = no clear trap). */
  trap: string | null;
  choice: string | null;
  /** Share of real pupils who got it right, 0–1. */
  expected: number;
  timeMs: number | null;
  /** A test-like answer: a timed paper, a test-mode quiz or a plan sprint or check-in. */
  test: boolean;
  hintUsed: boolean;
  answeredAt: number;
  sessionId: number | null;
}

export const DAY_MS = 86_400_000;
/** Answers lose half their weight every 3 weeks. */
export const HALF_LIFE_DAYS = 21;
export const MIN_ANSWERS = 4;
export const STALL_MS = 150_000;
/** At most this many plan sessions a day, so missed days never pile up. */
export const DAILY_LIMIT = 2;
/** The last days before the contest: no new topics. */
export const TAPER_DAYS = 7;

export const weightOf = (at: number, now: number) => Math.pow(0.5, Math.max(0, now - at) / DAY_MS / HALF_LIFE_DAYS);

const share = (xs: PlanAnswer[], now: number, f: (a: PlanAnswer) => number) => {
  let w = 0;
  let s = 0;
  for (const a of xs) {
    const wi = weightOf(a.answeredAt, now);
    w += wi;
    s += wi * f(a);
  }
  return w > 0 ? s / w : null;
};

interface RawStat {
  theme: Theme;
  acc: number | null;
  answers: number;
  label: ThemeLabel;
  stretch: boolean;
  why: string;
}

/** Labels one theme from its answers (newest count most). */
export function themeStat(theme: Theme, xs: PlanAnswer[], now: number): RawStat {
  const acc = share(xs, now, (a) => (a.correct ? 1 : 0));
  const base = { theme, acc: acc === null ? null : Math.round(acc * 100), answers: xs.length, stretch: false };
  if (xs.length < MIN_ANSWERS || acc === null) return { ...base, label: "new", why: xs.length ? `Only ${xs.length} answer${xs.length === 1 ? "" : "s"} so far.` : "Not tried yet." };
  const expected = share(xs, now, (a) => a.expected) ?? 0.4;
  const vsPupils = acc - expected;
  const test = xs.filter((a) => a.test);
  const practice = xs.filter((a) => !a.test);
  const testAcc = test.length >= 3 ? share(test, now, (a) => (a.correct ? 1 : 0)) : null;
  const practiceAcc = practice.length >= 3 ? share(practice, now, (a) => (a.correct ? 1 : 0)) : null;
  const wrongPicks = xs.filter((a) => !a.correct && !a.blank);
  const trapped = wrongPicks.filter((a) => a.trap !== null && a.choice === a.trap).length;

  if (acc < 0.45 && vsPupils < 0.1) return { ...base, label: "gap", why: `${base.acc}% right, about the same or below most pupils.` };
  if (testAcc !== null && practiceAcc !== null && practiceAcc - testAcc >= 0.25 && practiceAcc >= 0.55)
    return { ...base, label: "leaky", why: `${Math.round(practiceAcc * 100)}% in practice, ${Math.round(testAcc * 100)}% in tests.` };
  if (wrongPicks.length >= 3 && trapped / wrongPicks.length >= 0.5) return { ...base, label: "leaky", why: `${trapped} of ${wrongPicks.length} wrong answers were the common trap.` };
  if (acc >= 0.7 || (acc >= 0.55 && vsPupils >= 0.2)) {
    const hard = xs.filter((a) => a.difficulty >= 4).length;
    return { ...base, label: "strength", stretch: hard < 2, why: hard < 2 ? "Strong here: time for harder ones." : `${base.acc}% right, well above most pupils.` };
  }
  return { ...base, label: "building", why: `${base.acc}% right. Keep going.` };
}

/** How many questions of each theme a paper has, from the papers since 2019. */
export function perPaper(pool: { theme: Theme; year: number }[]): Record<Theme, number> {
  const recent = pool.filter((q) => q.year >= 2019);
  const years = new Set(recent.map((q) => q.year)).size || 1;
  const out = Object.fromEntries(THEME_KEYS.map((t) => [t, 0])) as Record<Theme, number>;
  for (const q of recent) out[q.theme] += 1;
  for (const t of THEME_KEYS) out[t] = Math.round((out[t] / years) * 10) / 10;
  return out;
}

export interface MapInput {
  answers: PlanAnswer[];
  now: number;
  perPaper: Record<Theme, number>;
  /** Theme accuracies from yesterday's map and from the last check-ins (newest last). */
  yesterday: Partial<Record<Theme, number>> | null;
  checkins: Partial<Record<Theme, number>>[];
}

/** Every theme with its label, change since yesterday and since the last check-in, and regression flag. */
export function themeMap(input: MapInput): ThemeStat[] {
  const by = new Map<Theme, PlanAnswer[]>();
  for (const a of input.answers) by.set(a.theme, [...(by.get(a.theme) ?? []), a]);
  const last = input.checkins.at(-1) ?? null;
  return THEME_KEYS.map((t) => {
    const s = themeStat(t, by.get(t) ?? [], input.now);
    const diff = (before: Partial<Record<Theme, number>> | null) => (s.acc === null || !before || before[t] === undefined ? null : s.acc - before[t]!);
    return { ...s, name: THEMES[t], perPaper: input.perPaper[t] ?? 0, dayChange: diff(input.yesterday), weekChange: diff(last), regression: isRegression(t, input.checkins, s.acc) };
  });
}

/** A theme that was good (60+) and then dropped by 5 or more points at two check-ins in a row. */
export function isRegression(t: Theme, checkins: Partial<Record<Theme, number>>[], now: number | null): boolean {
  const xs = [...checkins.map((c) => c[t]), now].filter((x): x is number => typeof x === "number").slice(-3);
  if (xs.length < 3) return false;
  const [a, b, c] = xs as [number, number, number];
  return a >= 60 && b <= a - 5 && c <= b - 5;
}

const LABEL_PRIORITY: Record<ThemeLabel, number> = { gap: 3, leaky: 2.5, new: 1.5, building: 1.2, strength: 0 };

/**
 * The themes for the two "fix a gap" sessions, most useful first: weak themes that come up often in a paper.
 * A regression always goes first. `usable` = themes with enough questions left to practise.
 */
export function gapThemes(map: ThemeStat[], usable: Set<Theme>, lastTheme: Theme | null): Theme[] {
  // Weak and frequent both matter: a 10% theme that comes up twice a paper beats a 40% theme that comes up three times.
  const score = (s: ThemeStat) => (s.regression ? 100 : 0) + LABEL_PRIORITY[s.label] * (0.6 + s.perPaper) * (1.2 - (s.acc ?? 50) / 100);
  const ranked = map.filter((s) => usable.has(s.theme) && (s.label !== "strength" || s.regression)).sort((a, b) => score(b) - score(a));
  const fresh = ranked.filter((s) => s.theme !== lastTheme);
  return (fresh.length ? fresh : ranked).map((s) => s.theme);
}

/** The order of a cycle. In the taper week the gap sessions become light review. */
export function kindOf(slot: Slot, taper: boolean): PlanKind {
  if (slot === 2) return "sprint";
  if (slot === 4) return "push";
  if (slot === 5) return "checkin";
  return taper ? "review" : "gap";
}

/** After the last finished plan session (cycle, slot), the next one. */
export function nextSlot(last: { cycle: number; slot: Slot } | null): { cycle: number; slot: Slot } {
  if (!last) return { cycle: 1, slot: 1 };
  return last.slot === 5 ? { cycle: last.cycle + 1, slot: 1 } : { cycle: last.cycle, slot: (last.slot + 1) as Slot };
}

/** Week-by-week test habits (Monday keys), oldest first. */
export function habits(answers: (PlanAnswer & { week: string })[], weeks: string[]): PlanHabits[] {
  const pct = (n: number, d: number, min: number) => (d >= min ? Math.round((n / d) * 100) : null);
  return weeks.map((week) => {
    const xs = answers.filter((a) => a.week === week);
    const tests = xs.filter((a) => a.test);
    const warm = tests.filter((a) => a.tier === "warm-up");
    const wrong = xs.filter((a) => !a.correct && !a.blank);
    const timed = xs.filter((a) => a.timeMs !== null);
    return {
      week,
      answers: xs.length,
      warmUp: pct(warm.filter((a) => a.correct).length, warm.length, 4),
      traps: pct(wrong.filter((a) => a.trap !== null && a.choice === a.trap).length, wrong.length, 3),
      stalls: pct(timed.filter((a) => (a.timeMs ?? 0) > STALL_MS).length, timed.length, 5),
      blanks: pct(tests.filter((a) => a.blank).length, tests.length, 5),
    };
  });
}

/**
 * A likely full-paper score (out of 150) from her recent test-like answers: per third of the paper,
 * 10 questions × (5 × share right + 1 × share blank), with a range from how many answers there are.
 */
export function estimate(answers: PlanAnswer[], now: number, days = 28): { low: number; mid: number; high: number; answers: number } | null {
  const xs = answers.filter((a) => a.test && now - a.answeredAt <= days * DAY_MS);
  if (xs.length < 15) return null;
  const all = xs.filter((a) => a.correct).length / xs.length;
  let mid = 0;
  let variance = 0;
  for (const tier of ["warm-up", "core", "challenge"] as const) {
    const t = xs.filter((a) => a.tier === tier);
    // A few answers lean towards her overall share, so one lucky quiz doesn't swing it.
    const right = (t.filter((a) => a.correct).length + 3 * all * (tier === "warm-up" ? 1.2 : tier === "core" ? 0.8 : 0.4)) / (t.length + 3);
    const blank = (t.filter((a) => a.blank).length + 0.3) / (t.length + 3);
    const r = Math.min(1, right);
    mid += 10 * (5 * r + Math.min(1 - r, blank));
    variance += (100 * 25 * r * (1 - r)) / (t.length + 3);
  }
  const spread = Math.min(25, Math.round(1.3 * Math.sqrt(variance)));
  const m = Math.round(Math.min(150, mid));
  return { low: Math.max(0, m - spread), mid: m, high: Math.min(150, m + spread), answers: xs.length };
}

/** Theme accuracies as a compact map, for snapshots. */
export const accOf = (map: ThemeStat[]): Partial<Record<Theme, number>> => Object.fromEntries(map.filter((s) => s.acc !== null && s.answers >= MIN_ANSWERS).map((s) => [s.theme, s.acc!]));

/** Themes that moved 5 points or more since yesterday. */
export function changes(map: ThemeStat[]): { up: Theme[]; down: Theme[] } {
  return {
    up: map.filter((s) => (s.dayChange ?? 0) >= 5).map((s) => s.theme),
    down: map.filter((s) => (s.dayChange ?? 0) <= -5).map((s) => s.theme),
  };
}
