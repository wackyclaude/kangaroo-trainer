// The "Today" experience (wizBRAIN): today's mission, streak and level, mistakes, and Boosts.
import { and, asc, eq, isNotNull } from "drizzle-orm";
import type { Db } from "../db/client.js";
import { boostDone, practiceSession, profile } from "../db/schema.js";
import { THEMES, type Theme } from "../../shared/themes.js";
import { BOOSTS } from "../../shared/boosts.js";
import { levelOf, type BoostCard, type MissionStep, type MistakeItem, type QuestView } from "../../shared/quest.js";
import type { SessionSettings } from "../../shared/types.js";
import { addDays, dayKey, mondayOf } from "../rewards/model.js";
import { buildRewards, HOME_TIME_ZONE } from "../rewards/store.js";
import { imageUrl } from "../practice/contest.js";
import { createSession } from "../practice/engine.js";
import { shuffle } from "../insights/pick.js";
import { brainPool, paperYears, planAnswers, planState } from "../plan/store.js";

const DAY_MS = 86_400_000;
/** A Boost is suggested again after this many days if the theme is still weak. */
const BOOST_AGAIN_DAYS = 21;

const weekdayOf = (key: string) => new Date(`${key}T12:00:00Z`).getUTCDay();

/** Days with practice: a weekday without any breaks the streak, except one "freeze" per week; weekends never break it. */
export function streakOf(active: Set<string>, today: string): { days: number; freezeUsed: boolean } {
  let day = active.has(today) ? today : addDays(today, -1);
  let days = 0;
  const frozen = new Set<string>();
  let freezeUsed = false;
  for (let i = 0; i < 400; i++) {
    const wd = weekdayOf(day);
    if (active.has(day)) days++;
    else if (wd !== 0 && wd !== 6) {
      const week = mondayOf(day);
      if (frozen.has(week)) break;
      frozen.add(week);
      if (week === mondayOf(today)) freezeUsed = true;
    }
    day = addDays(day, -1);
  }
  return { days, freezeUsed };
}

function bestStreak(active: Set<string>): number {
  const days = [...active].sort();
  let best = 0;
  for (const d of days) best = Math.max(best, streakOf(active, d).days);
  return best;
}

interface Ctx {
  pool: ReturnType<typeof brainPool>;
  answers: ReturnType<typeof planAnswers>;
  reserved: Set<number>;
}

function context(db: Db, profileId: number): Ctx {
  const pool = brainPool(db);
  const answers = planAnswers(db, profileId, new Map(pool.map((q) => [q.row.id, q])));
  const sessions = db.select().from(practiceSession).where(and(eq(practiceSession.profileId, profileId), eq(practiceSession.contest, "brain"))).all();
  return { pool, answers, reserved: new Set(paperYears(pool, answers, sessions).reserved) };
}

/** Questions whose last answer was wrong or blank, newest first. */
export function mistakesList(db: Db, profileId: number, ctx = context(db, profileId)): MistakeItem[] {
  const last = new Map<string, (typeof ctx.answers)[number]>();
  for (const a of ctx.answers) last.set(a.questionId, a);
  const byId = new Map(ctx.pool.map((q) => [q.row.id, q]));
  return [...last.values()]
    // A blank counts when it was a real skip: in a test, or after looking at the question (not a quiz stopped early).
    .filter((a) => !a.correct && (a.choice !== null || a.test || (a.timeMs ?? 0) > 0))
    .sort((a, b) => b.answeredAt - a.answeredAt)
    .map((a) => {
      const q = byId.get(a.questionId)!;
      return { questionId: a.questionId, year: a.year, number: a.number, theme: a.theme, themeName: THEMES[a.theme], imageUrl: imageUrl(q.row.imagePath), choice: a.choice, answeredAt: a.answeredAt };
    });
}

/** Starts a practice quiz with some of her mistakes (all of them by default, at most 15). */
export function startRetry(db: Db, profileId: number, ids: string[] | null, now = Date.now()): { id: number } | { error: string } {
  const list = mistakesList(db, profileId);
  const wanted = ids ? list.filter((m) => ids.includes(m.questionId)) : list;
  const pick = wanted.slice(0, 15);
  if (pick.length === 0) return { error: "No mistakes to fix. Nice!" };
  const rows = new Map(brainPool(db).map((q) => [q.row.id, q.row]));
  const settings: SessionSettings = { help: "practice", timerMinutes: null, contest: "brain", count: pick.length };
  return { id: createSession(db, profileId, "focus", null, settings, pick.map((m) => rows.get(m.questionId)!), now) };
}

/** The "your turn" part of a Boost: 3 easy questions of the theme, with hints and worked steps. */
export function startBoostPractice(db: Db, profileId: number, theme: Theme, now = Date.now()): { id: number } | { error: string } {
  const ctx = context(db, profileId);
  const answered = new Set(ctx.answers.map((a) => a.questionId));
  const ok = ctx.pool.filter((q) => q.theme === theme && !ctx.reserved.has(q.row.year));
  const fresh = (max: number) => shuffle(ok.filter((q) => q.difficulty <= max && !answered.has(q.row.id)));
  let pick = fresh(2);
  if (pick.length < 3) pick = [...pick, ...fresh(3).filter((q) => !pick.includes(q))];
  if (pick.length < 3) pick = [...pick, ...shuffle(ok.filter((q) => q.difficulty <= 3 && !pick.includes(q)))];
  pick = pick.slice(0, 3).sort((a, b) => a.difficulty - b.difficulty);
  if (pick.length === 0) return { error: "No questions for this theme yet." };
  const settings: SessionSettings = { help: "learn", timerMinutes: null, contest: "brain", count: pick.length, boost: theme };
  return { id: createSession(db, profileId, "focus", null, settings, pick.map((q) => q.row), now) };
}

export function recordBoost(db: Db, profileId: number, theme: Theme, right: number, of: number, now = Date.now()): void {
  db.insert(boostDone).values({ profileId, theme, right, of, doneAt: now }).run();
}

/** Everything the Today screen shows. */
export function questView(db: Db, profileId: number, now = Date.now()): QuestView | null {
  const plan = planState(db, profileId, now);
  if (!plan) return null;
  const v = plan.view;
  const p = db.select().from(profile).where(eq(profile.id, profileId)).get()!;
  const today = v.today;
  const weekday = weekdayOf(today);
  const ctx = context(db, profileId);
  const mistakes = mistakesList(db, profileId, ctx);

  const boostRows = db.select().from(boostDone).where(eq(boostDone.profileId, profileId)).orderBy(asc(boostDone.doneAt)).all();
  const boostsToday = boostRows.filter((b) => dayKey(b.doneAt, HOME_TIME_ZONE) === today);
  const boostRecent = (t: Theme) => boostRows.some((b) => b.theme === t && now - b.doneAt < BOOST_AGAIN_DAYS * DAY_MS);

  // Finished brain quizzes (for the streak and today's done steps).
  const finished = db
    .select()
    .from(practiceSession)
    .where(and(eq(practiceSession.profileId, profileId), eq(practiceSession.contest, "brain"), isNotNull(practiceSession.endedAt)))
    .all();
  // A day counts when she answered something, finished a quiz or did a Boost.
  const active = new Set([...ctx.answers.map((a) => dayKey(a.answeredAt, HOME_TIME_ZONE)), ...finished.map((s) => dayKey(s.endedAt!, HOME_TIME_ZONE)), ...boostRows.map((b) => dayKey(b.doneAt, HOME_TIME_ZONE))]);
  const plannedToday = finished.filter((s) => (s.settings as SessionSettings).plan && dayKey(s.endedAt!, HOME_TIME_ZONE) === today).sort((a, b) => a.endedAt! - b.endedAt!);

  // ---- Today's mission ----
  const steps: MissionStep[] = [];
  for (const b of boostsToday) {
    const boost = BOOSTS[b.theme as Theme];
    if (boost && !steps.some((s) => s.theme === b.theme)) steps.push({ kind: "boost", title: `Boost: ${boost.title}`, detail: THEMES[b.theme as Theme], minutes: boost.minutes, done: true, theme: b.theme as Theme });
  }
  const sessionStep = (): MissionStep | null => {
    if (plannedToday.length > 0) {
      const tag = (plannedToday[0]!.settings as SessionSettings).plan!;
      return { kind: "session", title: `Session ${tag.slot} of 5`, detail: tag.theme ? THEMES[tag.theme] : "", minutes: 30, done: true };
    }
    if (!v.next) return null;
    return { kind: "session", title: v.next.title, detail: `Session ${v.next.slot} of 5 · ${v.next.aim}`, minutes: v.next.minutes, done: false };
  };
  const addBoostFor = (theme: Theme | null | undefined) => {
    if (!theme || !BOOSTS[theme] || boostRecent(theme) || steps.some((s) => s.theme === theme)) return;
    const b = BOOSTS[theme]!;
    steps.unshift({ kind: "boost", title: `Boost: ${b.title}`, detail: `${THEMES[theme]}: about ${b.minutes} minutes, before today's session`, minutes: b.minutes, done: false, theme });
  };

  const paperDoneToday = finished.some((s) => s.mode === "paper" && (s.settings as SessionSettings).help === "test" && dayKey(s.endedAt!, HOME_TIME_ZONE) === today);
  let rest = false;
  if (weekday === 6 && (v.paper.year || paperDoneToday)) {
    // Saturday: the week's paper.
    steps.push({ kind: "paper", title: paperDoneToday ? "This week's paper" : `Paper: wizBRAIN ${v.paper.year}`, detail: "30 questions, 75 minutes in one go. Then look at your mistakes.", minutes: 75, done: paperDoneToday, paperYear: v.paper.year ?? undefined });
  } else if (weekday === 0 && v.thisWeek >= 5 && plannedToday.length === 0) {
    rest = true;
  } else {
    const s = sessionStep();
    if (s) {
      if (!s.done && v.next?.kind === "gap") addBoostFor(v.next.theme);
      steps.push(s);
    }
  }
  const complete = steps.length > 0 ? steps.every((s) => s.done) : true;

  let bonus: MissionStep | null = null;
  if (complete) {
    if (v.next && !v.open && v.doneToday < v.limitToday && v.thisWeek < 5 && !rest) bonus = { kind: "session", title: `Bonus: ${v.next.title}`, detail: "Ahead of plan? One more session today, if you feel like it.", minutes: v.next.minutes, done: false };
    else if (mistakes.length > 0) bonus = { kind: "mistakes", title: "Bonus: fix 5 mistakes", detail: `${mistakes.length} question${mistakes.length === 1 ? "" : "s"} waiting in Mistakes.`, minutes: 10, done: false };
  }

  // ---- Boost cards, most useful first ----
  const map = new Map(v.themes.map((t) => [t.theme, t]));
  const boosts: BoostCard[] = (Object.keys(BOOSTS) as Theme[])
    .map((t) => {
      const b = BOOSTS[t]!;
      const stat = map.get(t);
      const rows = boostRows.filter((r) => r.theme === t);
      const best = rows.reduce<{ right: number; of: number } | null>((m, r) => (!m || r.right / r.of > m.right / m.of ? { right: r.right, of: r.of } : m), null);
      const last = rows.at(-1);
      return {
        theme: t,
        name: THEMES[t],
        title: b.title,
        perPaper: stat?.perPaper ?? 0,
        mistakes: mistakes.filter((m) => m.theme === t).length,
        best: best ? `${best.right}/${best.of}` : null,
        lastDone: last ? dayKey(last.doneAt, HOME_TIME_ZONE) : null,
        suggested: !!stat && (stat.label === "gap" || stat.label === "leaky" || stat.regression) && !boostRecent(t),
      };
    })
    .sort((a, b) => Number(b.suggested) - Number(a.suggested) || b.mistakes + b.perPaper * 2 - (a.mistakes + a.perPaper * 2));

  const rewards = buildRewards(db, profileId, now)?.rewards;
  const stars = rewards?.stars.total ?? 0;
  const streak = streakOf(active, today);
  // A timed paper she started and hasn't finished.
  const openPaper = v.open
    ? undefined
    : db
        .select()
        .from(practiceSession)
        .where(and(eq(practiceSession.profileId, profileId), eq(practiceSession.contest, "brain"), eq(practiceSession.mode, "paper")))
        .all()
        .reverse()
        // Only a recent one: an old abandoned paper shouldn't block today's mission.
        .find((s) => s.endedAt === null && (s.settings as SessionSettings).help === "test" && now - s.startedAt < 3 * DAY_MS);
  return {
    nickname: p.nickname,
    today,
    weekday,
    contest: v.contest,
    mission: { steps, complete, rest, bonus },
    open: v.open ?? (openPaper ? { sessionId: openPaper.id, title: `Paper: wizBRAIN ${openPaper.paperYear}` } : null),
    streak: { days: streak.days, best: Math.max(streak.days, bestStreak(active)), freezeUsed: streak.freezeUsed },
    level: { ...levelOf(stars), stars },
    week: { sessions: v.thisWeek, goal: 5, paper: !!v.paper.done },
    boosts,
    mistakes: mistakes.length,
  };
}
