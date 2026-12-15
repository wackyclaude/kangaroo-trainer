// The wizBRAIN plan: reads the answer log, keeps the daily and check-in snapshots, and picks each session's questions.
import { and, asc, desc, eq } from "drizzle-orm";
import type { Db } from "../db/client.js";
import { attempt, planSnapshot, practiceSession, profile, question, sessionQuestion } from "../db/schema.js";
import { THEMES, themeOf, type Theme } from "../../shared/themes.js";
import type { FocusArea, SessionSettings, Tier } from "../../shared/types.js";
import type { PlanCheckin, PlanKind, PlanSessionInfo, PlanSlotState, PlanTag, PlanView, Slot, ThemeStat, TrapQuestion } from "../../shared/plan.js";
import { pupilStats } from "../content/pupils.js";
import { DEFAULT_COMPARE_GROUP, groupsFor } from "../../shared/benchmarks.js";
import { contestFor } from "../readiness/model.js";
import { addDays, dayKey, mondayOf } from "../rewards/model.js";
import { HOME_TIME_ZONE } from "../rewards/store.js";
import { imageUrl, inContest } from "../practice/contest.js";
import { createSession, finishSession } from "../practice/engine.js";
import { afterSessionEnded, reviewQueue } from "../insights/store.js";
import { shuffle } from "../insights/pick.js";
import {
  accOf,
  changes,
  DAILY_LIMIT,
  DAY_MS,
  estimate,
  gapThemes,
  habits,
  kindOf,
  nextSlot,
  perPaper,
  TAPER_DAYS,
  themeMap,
  type PlanAnswer,
} from "./model.js";

type QuestionRow = typeof question.$inferSelect;
type SessionRow = typeof practiceSession.$inferSelect;

/** A wizBRAIN question with its theme and how real pupils did on it. */
export interface PoolQuestion {
  row: QuestionRow;
  theme: Theme;
  expected: number;
  trap: string | null;
  trapPct: number;
  difficulty: number;
}

const FALLBACK_RIGHT: Record<number, number> = { 1: 0.6, 2: 0.42, 3: 0.27, 4: 0.15, 5: 0.07 };

const poolCache = new Map<string, PoolQuestion>();

/** Every usable wizBRAIN question (not voided), with its theme. */
export function brainPool(db: Db): PoolQuestion[] {
  const rows = db.select().from(question).where(inContest("brain")).all();
  return rows
    .filter((q) => q.voidNote === null)
    .map((row) => {
      const key = `${row.id}:${row.updatedAt}`;
      const hit = poolCache.get(key);
      if (hit) return hit;
      const stats = pupilStats(row.level, row.year, row.number, row.answer);
      const difficulty = row.difficulty ?? 3;
      const pq: PoolQuestion = {
        row,
        theme: themeOf({ text: row.text, focusPrimary: row.focusPrimary, hintEn: row.hintEn, solutionSteps: row.solutionSteps, solutionEn: row.solutionEn }),
        expected: stats ? stats.right / 100 : (FALLBACK_RIGHT[difficulty] ?? 0.3),
        trap: stats?.trap?.choice ?? null,
        trapPct: stats?.trap?.pct ?? 0,
        difficulty,
      };
      poolCache.set(key, pq);
      return pq;
    });
}

const planOf = (s: Pick<SessionRow, "settings">): PlanTag | undefined => (s.settings as SessionSettings).plan;

/** Final answers to wizBRAIN questions, one per question per quiz. Unfinished tests don't count yet. */
export function planAnswers(db: Db, profileId: number, pool: Map<string, PoolQuestion>, upTo = Number.MAX_SAFE_INTEGER): PlanAnswer[] {
  const rows = db
    .select({ a: attempt, s: practiceSession })
    .from(attempt)
    .innerJoin(question, eq(question.id, attempt.questionId))
    .leftJoin(practiceSession, eq(practiceSession.id, attempt.sessionId))
    .where(and(eq(attempt.profileId, profileId), inContest("brain")))
    .orderBy(asc(attempt.id))
    .all();
  const finals = new Map<string, PlanAnswer>();
  for (const { a, s } of rows) {
    const q = pool.get(a.questionId);
    if (!q || a.answeredAt > upTo) continue;
    const settings = (s?.settings ?? null) as SessionSettings | null;
    if (s && s.endedAt === null && settings?.help === "test") continue;
    if (s && s.endedAt !== null && s.endedAt > upTo) continue;
    const kind = settings?.plan?.kind;
    const test = a.source === "paper" || settings?.help === "test" || kind === "sprint" || kind === "checkin";
    const key = `${a.sessionId ?? `x${a.id}`}:${a.questionId}`;
    const prev = finals.get(key);
    finals.set(key, {
      questionId: q.row.id,
      year: q.row.year,
      number: q.row.number,
      tier: q.row.tier as Tier,
      difficulty: q.difficulty,
      theme: q.theme,
      correct: a.correct,
      blank: a.choice === null,
      trap: q.trap,
      choice: a.choice,
      expected: q.expected,
      timeMs: a.timeMs === null && !prev?.timeMs ? null : (prev?.timeMs ?? 0) + (a.timeMs ?? 0),
      test,
      hintUsed: (prev?.hintUsed ?? false) || a.hintUsed,
      answeredAt: a.answeredAt,
      sessionId: a.sessionId,
    });
  }
  return [...finals.values()].sort((x, y) => x.answeredAt - y.answeredAt);
}

const brainSessions = (db: Db, profileId: number) =>
  db
    .select()
    .from(practiceSession)
    .where(and(eq(practiceSession.profileId, profileId), eq(practiceSession.contest, "brain")))
    .orderBy(asc(practiceSession.startedAt))
    .all();

/** Finishes plan quizzes whose time ran out, so the plan moves on. */
function settleExpired(db: Db, sessions: SessionRow[], now: number): boolean {
  let changed = false;
  for (const s of sessions) {
    const m = (s.settings as SessionSettings).timerMinutes;
    if (!s.endedAt && planOf(s) && m && now > s.startedAt + m * 60_000 + 15_000) {
      finishSession(db, s.id, s.profileId, s.startedAt + m * 60_000);
      afterSessionEnded(db, s.profileId, s.startedAt + m * 60_000, "brain");
      changed = true;
    }
  }
  return changed;
}

// ---- Papers ----

/** Paper years she hasn't seen (3 questions or fewer answered), newest first: kept for the weekly mock. */
export function paperYears(pool: PoolQuestion[], answers: PlanAnswer[], sessions: SessionRow[]) {
  const sizes = new Map<number, number>();
  for (const q of pool) sizes.set(q.row.year, (sizes.get(q.row.year) ?? 0) + 1);
  const years = [...sizes].filter(([, n]) => n >= 20).map(([y]) => y);
  const seen = new Map<number, Set<string>>();
  for (const a of answers) seen.set(a.year, (seen.get(a.year) ?? new Set()).add(a.questionId));
  const finished = new Set(sessions.filter((s) => s.mode === "paper" && s.endedAt !== null).map((s) => s.paperYear));
  const unseen = years.filter((y) => !finished.has(y) && (seen.get(y)?.size ?? 0) <= 3).sort((a, b) => b - a);
  const partly = years.filter((y) => !finished.has(y) && (seen.get(y)?.size ?? 0) > 3).sort((a, b) => b - a);
  // Keep up to 4 unseen papers for the weekly mock, but always leave at least 8 papers for the sessions.
  return { unseen, partly, reserved: unseen.slice(0, Math.max(0, Math.min(4, years.length - 8))) };
}

// ---- Picking questions ----

interface PickCtx {
  pool: PoolQuestion[];
  reserved: Set<number>;
  answered: Set<string>;
  rightRecently: Set<string>;
  taken: Set<string>;
}

/** Never-answered first, then not answered right lately; random within each group. */
function take(ctx: PickCtx, cands: PoolQuestion[], n: number): PoolQuestion[] {
  const ok = cands.filter((q) => !ctx.reserved.has(q.row.year) && !ctx.taken.has(q.row.id));
  const groups = [ok.filter((q) => !ctx.answered.has(q.row.id)), ok.filter((q) => ctx.answered.has(q.row.id) && !ctx.rightRecently.has(q.row.id)), ok.filter((q) => ctx.rightRecently.has(q.row.id))];
  const out: PoolQuestion[] = [];
  for (const g of groups) for (const q of shuffle(g)) if (out.length < n) out.push(q);
  for (const q of out) ctx.taken.add(q.row.id);
  return out;
}

const hasSteps = (q: PoolQuestion) => (q.row.solutionSteps?.length ?? 0) > 0 || q.row.solutionEn !== null;
const easiestFirst = (a: PoolQuestion, b: PoolQuestion) => a.difficulty - b.difficulty || a.row.number - b.row.number;

function dueReviews(db: Db, profileId: number, ctx: PickCtx, n: number, now: number): PoolQuestion[] {
  const byId = new Map(ctx.pool.map((q) => [q.row.id, q]));
  const out: PoolQuestion[] = [];
  for (const r of reviewQueue(db, profileId, now)) {
    const q = byId.get(r.questionId);
    if (r.due && q && !ctx.reserved.has(q.row.year) && !ctx.taken.has(q.row.id) && out.length < n) out.push(q);
  }
  for (const q of out) ctx.taken.add(q.row.id);
  return out;
}

/** The check-in always has the same mix, so week-to-week scores compare fairly. */
const CHECKIN: [Tier, FocusArea][] = [
  ["warm-up", "NUM"],
  ["warm-up", "SPA"],
  ["warm-up", "GEO"],
  ["warm-up", "LOG"],
  ["core", "NUM"],
  ["core", "GEO"],
  ["core", "SPA"],
  ["core", "ALG"],
  ["challenge", "NUM"],
  ["challenge", "LOG"],
];

export interface Built {
  info: PlanSessionInfo;
  settings: SessionSettings;
  questions: QuestionRow[];
}

const SESSION_TEXT: Record<PlanKind, { title: string; minutes: number; steps: string[] }> = {
  gap: {
    title: "Fix a gap",
    minutes: 30,
    steps: ["Read the toolkit card (5 min).", "Do the questions. Hints and worked steps are on.", "When you get one wrong, read every step before moving on."],
  },
  sprint: {
    title: "Warm-up sprint",
    minutes: 30,
    steps: ["12 easy questions, 25 minutes, like questions 1–12 of the paper.", "Check every answer before you go on: re-read the question, look for the trap.", "No hints. Results at the end."],
  },
  push: {
    title: "Middle push",
    minutes: 25,
    steps: ["6 harder questions, like 13–20 of the paper. 18 minutes.", "2½-minute rule: no plan after 2½ minutes? Flag it, move on, come back later.", "Use the scratch pad for every drawing."],
  },
  checkin: {
    title: "Weekly check-in",
    minutes: 25,
    steps: ["10 mixed questions, 25 minutes, test rules.", "Always the same mix, so you can see your progress week by week.", "Blank beats a wild guess (1 point)."],
  },
  review: {
    title: "Light review",
    minutes: 25,
    steps: ["Old mistakes and easy warm-ups. No new topics this close to the contest.", "Hints and steps are on.", "Go slowly and check every answer."],
  },
};

/** Builds the next session's questions and settings. */
export function buildSession(
  db: Db,
  profileId: number,
  tag: { cycle: number; slot: Slot; kind: PlanKind },
  map: ThemeStat[],
  ctx: PickCtx,
  lastTheme: Theme | null,
  lastCheckin: number | null,
  now: number,
): Built | null {
  const text = SESSION_TEXT[tag.kind];
  // Themes with enough questions left to practise (6, or fewer when the bank is small).
  const counts = map.map((s) => ({ theme: s.theme, n: ctx.pool.filter((q) => q.theme === s.theme && !ctx.reserved.has(q.row.year) && q.difficulty <= 4).length }));
  const enough = Math.max(1, Math.min(6, ...counts.map((c) => c.n).filter((n) => n > 0).sort((a, b) => b - a).slice(0, 1)));
  const usable = new Set(counts.filter((c) => c.n >= enough).map((c) => c.theme));
  const themes = gapThemes(map, usable, lastTheme);
  const stat = (t: Theme) => map.find((s) => s.theme === t)!;
  let qs: PoolQuestion[] = [];
  let theme: Theme | null = null;
  let why = "";
  let aim = "";
  let target = 0;
  let settings: SessionSettings;

  switch (tag.kind) {
    case "gap": {
      // Slot 1: the most useful theme; slot 3: the next one (or a regression).
      theme = themes[tag.slot === 3 ? Math.min(1, themes.length - 1) : 0] ?? null;
      if (!theme) return null;
      const s = stat(theme);
      const reviews = dueReviews(db, profileId, ctx, 2, now);
      // Questions with worked steps first (the whole real bank has them).
      const inTheme = ctx.pool.filter((q) => q.theme === theme).sort((a, b) => Number(hasSteps(b)) - Number(hasSteps(a)));
      let main = take(ctx, inTheme.filter((q) => q.difficulty <= 3), 6);
      if (main.length < 6) main = [...main, ...take(ctx, inTheme.filter((q) => q.difficulty === 4), 6 - main.length)];
      qs = [...reviews, ...main.sort(easiestFirst)];
      why = s.regression ? `${s.name} dropped at two check-ins in a row, so it gets a refresher.` : `${s.name}: ${s.why} About ${s.perPaper} question${s.perPaper === 1 ? "" : "s"} per paper.`;
      target = Math.ceil(qs.length * 0.75);
      aim = `${target} of ${qs.length} right${reviews.length ? ` (the first ${reviews.length} are old mistakes)` : ""}.`;
      settings = { help: "learn", timerMinutes: null };
      break;
    }
    case "review": {
      const reviews = dueReviews(db, profileId, ctx, 5, now);
      const warm = take(ctx, ctx.pool.filter((q) => q.row.tier === "warm-up" && q.difficulty <= 2), 8 - reviews.length);
      qs = [...reviews, ...warm.sort(easiestFirst)];
      why = "The contest is close: keep it light and confident.";
      target = Math.ceil(qs.length * 0.75);
      aim = `${target} of ${qs.length} right, taking your time.`;
      settings = { help: "practice", timerMinutes: null };
      break;
    }
    case "sprint": {
      const warm = (q: PoolQuestion) => q.row.tier === "warm-up";
      const weak = new Set(themes.slice(0, 4));
      const fromWeak = take(ctx, ctx.pool.filter((q) => warm(q) && weak.has(q.theme) && q.difficulty <= 3), 6);
      let rest = take(ctx, ctx.pool.filter((q) => warm(q) && q.difficulty <= 2), 12 - fromWeak.length);
      if (fromWeak.length + rest.length < 12) rest = [...rest, ...take(ctx, ctx.pool.filter(warm), 12 - fromWeak.length - rest.length)];
      qs = [...fromWeak, ...rest].sort(easiestFirst);
      why = "Questions 1–12 are 60 of the 150 points. This is where scores are won or lost.";
      target = Math.max(1, qs.length - 1);
      aim = `${target} of ${qs.length} right. Every answer checked.`;
      settings = { help: "test", timerMinutes: 25 };
      break;
    }
    case "push": {
      const order = [...map].sort((a, b) => Number(b.stretch) - Number(a.stretch) || (b.acc ?? 0) - (a.acc ?? 0));
      const good = new Set(order.filter((s) => s.label === "strength" || s.label === "building").slice(0, 6).map((s) => s.theme));
      const core = (q: PoolQuestion) => q.row.tier === "core" && q.difficulty >= 3 && q.difficulty <= 4;
      qs = take(ctx, ctx.pool.filter((q) => core(q) && good.has(q.theme)), 6);
      if (qs.length < 6) qs = [...qs, ...take(ctx, ctx.pool.filter(core), 6 - qs.length)];
      qs.sort(easiestFirst);
      why = "Questions 13–20: your strongest themes at the next level up, so they turn into points.";
      target = Math.ceil(qs.length * 0.6);
      aim = `${target} of ${qs.length} right, and no question longer than 2½ minutes without a plan.`;
      settings = { help: "practice", timerMinutes: 18 };
      break;
    }
    case "checkin": {
      // Same tier, topic and difficulty band every week (falling back step by step if the bank runs short).
      const band: Record<Tier, [number, number]> = { "warm-up": [1, 2], core: [3, 3], challenge: [4, 4] };
      for (const [tier, focus] of CHECKIN) {
        const [lo, hi] = band[tier];
        const inBand = (q: PoolQuestion) => q.row.tier === tier && q.difficulty >= lo && q.difficulty <= hi;
        const tries = [(q: PoolQuestion) => inBand(q) && q.row.focusPrimary === focus, inBand, (q: PoolQuestion) => q.row.tier === tier];
        for (const f of tries) {
          const got = take(ctx, ctx.pool.filter(f), 1);
          if (got.length) {
            qs.push(...got);
            break;
          }
        }
      }
      why = "The same mix every week, so the score shows real progress.";
      target = Math.min(qs.length, lastCheckin === null ? 6 : lastCheckin + 1);
      aim = lastCheckin === null ? `${target} of ${qs.length} right.` : `Beat last week: ${target} of ${qs.length} right.`;
      settings = { help: "test", timerMinutes: 25 };
      break;
    }
  }
  if (qs.length < 3) return null;
  const plan: PlanTag = { cycle: tag.cycle, slot: tag.slot, kind: tag.kind, target, ...(theme ? { theme } : {}), ...(tag.kind === "push" ? { flagRule: true } : {}) };
  settings = { ...settings, contest: "brain", count: qs.length, plan };
  const title = tag.kind === "gap" && theme ? `${text.title}: ${THEMES[theme]}` : text.title;
  return {
    info: { slot: tag.slot, kind: tag.kind, title, theme, themeName: theme ? THEMES[theme] : null, why, aim, steps: text.steps, questions: qs.length, target, minutes: text.minutes },
    settings,
    questions: qs.map((q) => q.row),
  };
}

// ---- The plan view ----

interface Snap {
  acc: Partial<Record<Theme, number>>;
  right?: number;
  of?: number;
}

const rightOf = (answers: PlanAnswer[], sessionId: number) => answers.filter((a) => a.sessionId === sessionId && a.correct).length;
const sizeOf = (db: Db, sessionId: number) => db.select({ p: sessionQuestion.position }).from(sessionQuestion).where(eq(sessionQuestion.sessionId, sessionId)).all().length;

interface State {
  view: PlanView;
  build: () => Built | null;
}

/** Everything the plan tab shows. Also stores today's theme map and any missing check-in snapshots. */
export function planState(db: Db, profileId: number, now = Date.now()): State | null {
  const p = db.select().from(profile).where(eq(profile.id, profileId)).get();
  if (!p || p.role !== "student") return null;
  const poolList = brainPool(db);
  const pool = new Map(poolList.map((q) => [q.row.id, q]));
  let sessions = brainSessions(db, profileId);
  if (settleExpired(db, sessions, now)) sessions = brainSessions(db, profileId);
  const answers = planAnswers(db, profileId, pool);
  const today = dayKey(now, HOME_TIME_ZONE);
  const per = perPaper(poolList.map((q) => ({ theme: q.theme, year: q.row.year })));
  const planned = sessions.filter((s) => planOf(s));

  // Check-in snapshots: one per finished check-in, the map as it was when it ended.
  const snaps = db.select().from(planSnapshot).where(eq(planSnapshot.profileId, profileId)).orderBy(asc(planSnapshot.day), asc(planSnapshot.id)).all();
  const have = new Set(snaps.filter((s) => s.kind === "checkin").map((s) => s.sessionId));
  for (const s of planned) {
    if (planOf(s)!.kind !== "checkin" || !s.endedAt || have.has(s.id)) continue;
    const upTo = answers.filter((a) => a.answeredAt <= s.endedAt!);
    const map = themeMap({ answers: upTo, now: s.endedAt, perPaper: per, yesterday: null, checkins: [] });
    const data: Snap = { acc: accOf(map), right: rightOf(answers, s.id), of: sizeOf(db, s.id) };
    db.insert(planSnapshot).values({ profileId, kind: "checkin", day: dayKey(s.endedAt, HOME_TIME_ZONE), sessionId: s.id, data, createdAt: now }).run();
  }
  const checkinRows = db
    .select()
    .from(planSnapshot)
    .where(and(eq(planSnapshot.profileId, profileId), eq(planSnapshot.kind, "checkin")))
    .orderBy(asc(planSnapshot.day), asc(planSnapshot.id))
    .all();
  const checkins: PlanCheckin[] = checkinRows.map((r) => ({ day: r.day, sessionId: r.sessionId ?? 0, right: (r.data as Snap).right ?? 0, of: (r.data as Snap).of ?? 10 }));
  const yesterdayRow = db
    .select()
    .from(planSnapshot)
    .where(and(eq(planSnapshot.profileId, profileId), eq(planSnapshot.kind, "day")))
    .orderBy(desc(planSnapshot.day))
    .all()
    .find((r) => r.day < today);

  const map = themeMap({
    answers,
    now,
    perPaper: per,
    yesterday: yesterdayRow ? (yesterdayRow.data as Snap).acc : null,
    checkins: checkinRows.map((r) => (r.data as Snap).acc),
  });
  // Today's map (replaced on every visit today), for tomorrow's "since yesterday".
  db.delete(planSnapshot).where(and(eq(planSnapshot.profileId, profileId), eq(planSnapshot.kind, "day"), eq(planSnapshot.day, today))).run();
  db.insert(planSnapshot).values({ profileId, kind: "day", day: today, data: { acc: accOf(map) } satisfies Snap, createdAt: now }).run();

  // Where she is in the cycle.
  const finished = planned.filter((s) => s.endedAt !== null);
  const last = finished.at(-1);
  const lastTag = last ? planOf(last)! : null;
  const openRow = [...planned].reverse().find((s) => s.endedAt === null) ?? null;
  const next = nextSlot(lastTag ? { cycle: lastTag.cycle, slot: lastTag.slot } : null);
  const contest = contestFor(today, p.contestDate);
  const taper = contest.phase === "countdown" && contest.daysLeft <= TAPER_DAYS;
  const doneToday = finished.filter((s) => dayKey(s.endedAt!, HOME_TIME_ZONE) === today).length;
  const monday = mondayOf(today);
  const thisWeek = finished.filter((s) => dayKey(s.endedAt!, HOME_TIME_ZONE) >= monday).length;

  const slots: PlanSlotState[] = ([1, 2, 3, 4, 5] as Slot[]).map((slot) => {
    const done = finished.find((s) => planOf(s)!.cycle === next.cycle && planOf(s)!.slot === slot && slot < next.slot);
    const kind = kindOf(slot, taper);
    const tag = done ? planOf(done)! : null;
    return {
      slot,
      kind: tag?.kind ?? kind,
      title: tag?.theme ? `${SESSION_TEXT[tag.kind].title}: ${THEMES[tag.theme]}` : SESSION_TEXT[tag?.kind ?? kind].title,
      done: !!done,
      result: done ? `${rightOf(answers, done.id)}/${sizeOf(db, done.id)}` : null,
    };
  });

  // Papers: one a week, separate from the sessions.
  const years = paperYears(poolList, answers, sessions);
  // A paper counts when it was done under test rules (timed in the app, or on paper).
  const testPaper = (s: SessionRow) => s.mode === "paper" && s.endedAt !== null && ((s.settings as SessionSettings).help === "test" || (s.settings as SessionSettings).delivery === "paper");
  const paperThisWeek = [...sessions].reverse().find((s) => testPaper(s) && dayKey(s.endedAt!, HOME_TIME_ZONE) >= monday);
  const openPaper = [...sessions].reverse().find((s) => s.mode === "paper" && s.endedAt === null && s.paperYear !== null);
  const recommend = openPaper?.paperYear ?? years.unseen[0] ?? years.partly[0] ?? null;
  const paperWhy = openPaper
    ? `Finish the ${openPaper.paperYear} paper you started.`
    : years.unseen[0]
      ? `The newest paper you haven't seen: closest to January's style.`
      : years.partly[0]
        ? `You've seen some of these questions, but not as a full paper.`
        : "You've done every paper. Redo your lowest one.";

  const lastPaperRow = [...sessions].reverse().find((s) => testPaper(s) && s.score !== null);
  const avgYear = (() => {
    const g = groupsFor("wizBRAIN", DEFAULT_COMPARE_GROUP);
    for (let y = Number(today.slice(0, 4)); y >= 2012; y--) {
      const at = g.at(y);
      if (at) return { year: y, value: at.average, group: g.groupName };
    }
    return null;
  })();

  const lastGap = [...finished].reverse().find((s) => planOf(s)!.kind === "gap");
  const ctx: PickCtx = {
    pool: poolList,
    reserved: new Set(years.reserved),
    answered: new Set(answers.map((a) => a.questionId)),
    rightRecently: new Set(answers.filter((a) => a.correct && now - a.answeredAt < 30 * DAY_MS).map((a) => a.questionId)),
    taken: new Set(),
  };
  const kind = kindOf(next.slot, taper);
  const build = () => buildSession(db, profileId, { ...next, kind }, map, ctx, planOf(lastGap ?? { settings: {} })?.theme ?? null, checkins.at(-1)?.right ?? null, now);
  const limitReached = doneToday >= DAILY_LIMIT;
  const preview = openRow || limitReached ? null : buildSession(db, profileId, { ...next, kind }, map, { ...ctx, taken: new Set() }, planOf(lastGap ?? { settings: {} })?.theme ?? null, checkins.at(-1)?.right ?? null, now);

  const weeks = Array.from({ length: 6 }, (_, i) => addDays(monday, -7 * (5 - i)));
  const recentEnd = last?.endedAt ?? 0;
  const view: PlanView = {
    profileId,
    nickname: p.nickname,
    today,
    contest: { date: contest.date, daysLeft: contest.daysLeft, phase: contest.phase },
    taper,
    cycle: next.cycle,
    slots,
    next: preview?.info ?? null,
    open: openRow ? { sessionId: openRow.id, title: SESSION_TEXT[planOf(openRow)!.kind].title } : null,
    doneToday,
    limitToday: DAILY_LIMIT,
    thisWeek,
    paper: {
      year: paperThisWeek ? null : recommend,
      why: paperWhy,
      done: paperThisWeek ? { year: paperThisWeek.paperYear ?? 0, score: paperThisWeek.score ?? 0, sessionId: paperThisWeek.id } : null,
      reserved: years.reserved,
    },
    themes: map,
    since: { ...changes(map), yesterday: yesterdayRow?.day ?? null },
    regressions: map.filter((s) => s.regression).map((s) => s.theme),
    checkins,
    habits: habits(
      answers.map((a) => ({ ...a, week: mondayOf(dayKey(a.answeredAt, HOME_TIME_ZONE)) })),
      weeks,
    ),
    estimate: estimate(answers, now),
    lastPaper: lastPaperRow ? { year: lastPaperRow.paperYear ?? 0, score: lastPaperRow.score ?? 0 } : null,
    average: avgYear,
    wrapUp: last && now - recentEnd < 3 * 3600_000 && lastTag ? { sessionId: last.id, theme: lastTag.theme ?? null } : null,
  };
  return { view, build };
}

/** Starts the next plan session. Errors are messages for the student. */
export function startPlanSession(db: Db, profileId: number, now = Date.now()): { id: number } | { error: string; status: number } {
  const st = planState(db, profileId, now);
  if (!st) return { error: "Only students have a plan.", status: 403 };
  if (st.view.open) return { error: "Finish the session you started first.", status: 409 };
  if (st.view.doneToday >= DAILY_LIMIT) return { error: "That's two sessions today. The next one is tomorrow.", status: 409 };
  const built = st.build();
  if (!built) return { error: "No questions left for this session. Ask the admin to check the question bank.", status: 404 };
  const id = createSession(db, profileId, "focus", null, built.settings, built.questions, now);
  return { id };
}

/** A question where many pupils fell for one wrong answer, for the "spot the trap" wrap-up. */
export function trapQuestion(db: Db, profileId: number, theme: Theme | null): TrapQuestion | null {
  const poolList = brainPool(db);
  const pool = new Map(poolList.map((q) => [q.row.id, q]));
  const answers = planAnswers(db, profileId, pool);
  const sessions = brainSessions(db, profileId);
  const reserved = new Set(paperYears(poolList, answers, sessions).reserved);
  const good = poolList.filter((q) => q.trap && q.trapPct >= 20 && !reserved.has(q.row.year) && q.difficulty <= 4);
  const pick = shuffle(good.filter((q) => q.theme === theme))[0] ?? shuffle(good)[0];
  if (!pick || !pick.trap) return null;
  return {
    questionId: pick.row.id,
    label: `wizBRAIN ${pick.row.year}, question ${pick.row.number}`,
    imageUrl: imageUrl(pick.row.imagePath),
    answer: pick.row.answer,
    trap: pick.trap,
    trapPct: pick.trapPct,
    rightPct: Math.round(pick.expected * 100),
  };
}

