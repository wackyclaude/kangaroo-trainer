import { describe, expect, it } from "vitest";
import { themeOf } from "../src/shared/themes.js";
import { DAY_MS, estimate, gapThemes, habits, isRegression, kindOf, nextSlot, themeMap, themeStat, type PlanAnswer } from "../src/server/plan/model.js";
import { askAiPrompt } from "../src/web/components/AskAi.js";
import { addStudent, cookieFrom, makeApp, setupParent } from "./helpers.js";

const NOW = Date.UTC(2026, 11, 15, 12);

function ans(over: Partial<PlanAnswer> = {}): PlanAnswer {
  return {
    questionId: "q",
    year: 2020,
    number: 5,
    tier: "warm-up",
    difficulty: 2,
    theme: "angles",
    correct: true,
    blank: false,
    trap: "B",
    choice: "A",
    expected: 0.5,
    timeMs: 60_000,
    test: false,
    hintUsed: false,
    answeredAt: NOW - DAY_MS,
    sessionId: 1,
    ...over,
  };
}
const many = (n: number, over: Partial<PlanAnswer>) => Array.from({ length: n }, (_, i) => ans({ questionId: `q${i}`, ...over }));

describe("themes", () => {
  it("finds the theme from the words, then falls back to the topic", () => {
    expect(themeOf({ text: "Ann says Bob is a liar.", focusPrimary: "LOG" })).toBe("liars");
    expect(themeOf({ text: "What is angle x in degrees?", focusPrimary: "GEO" })).toBe("angles");
    expect(themeOf({ text: "The net is folded into a cube.", focusPrimary: "SPA" })).toBe("folding");
    expect(themeOf({ text: "", focusPrimary: "GEO", hintEn: "Find the shaded area." })).toBe("areas");
    expect(themeOf({ text: "Which is largest?", focusPrimary: "NUM" })).toBe("calculating");
  });
});

describe("theme labels", () => {
  it("needs a few answers first", () => {
    expect(themeStat("angles", many(3, {}), NOW).label).toBe("new");
  });
  it("spots gaps, leaks and strengths", () => {
    expect(themeStat("angles", many(6, { correct: false, choice: "C" }), NOW).label).toBe("gap");
    const leaky = [...many(4, { correct: true }), ...many(4, { correct: false, choice: "C", test: true })];
    expect(themeStat("angles", leaky, NOW)).toMatchObject({ label: "leaky" });
    const trapped = [...many(4, { correct: true }), ...many(3, { correct: false, choice: "B" })];
    expect(themeStat("angles", trapped, NOW).why).toContain("trap");
    expect(themeStat("angles", many(6, {}), NOW)).toMatchObject({ label: "strength", stretch: true });
  });
  it("lets old answers fade", () => {
    const old = many(6, { correct: false, choice: "C", answeredAt: NOW - 120 * DAY_MS });
    const fresh = many(4, { correct: true });
    expect(themeStat("angles", [...old, ...fresh], NOW).acc).toBeGreaterThan(70);
  });
});

describe("plan order", () => {
  it("runs five sessions a cycle, check-in last", () => {
    expect(nextSlot(null)).toEqual({ cycle: 1, slot: 1 });
    expect(nextSlot({ cycle: 1, slot: 3 })).toEqual({ cycle: 1, slot: 4 });
    expect(nextSlot({ cycle: 2, slot: 5 })).toEqual({ cycle: 3, slot: 1 });
    expect([1, 2, 3, 4, 5].map((s) => kindOf(s as 1, false))).toEqual(["gap", "sprint", "gap", "push", "checkin"]);
    expect(kindOf(1, true)).toBe("review");
  });
  it("puts regressions and frequent weak themes first", () => {
    const map = themeMap({
      answers: [...many(6, { theme: "angles", correct: false, choice: "C" }), ...many(6, { theme: "liars", correct: false, choice: "C" }), ...many(6, { theme: "digits" })],
      now: NOW,
      perPaper: { angles: 2, liars: 0.5, digits: 3 } as never,
      yesterday: null,
      checkins: [{ digits: 90 }, { digits: 80 }],
    });
    const usable = new Set(["angles", "liars", "digits"] as const);
    // Good at 90, then 80, then 70: two drops in a row.
    expect(isRegression("digits", [{ digits: 90 }, { digits: 80 }], 70)).toBe(true);
    expect(gapThemes(map, usable as never, null)[0]).toBe("angles");
    expect(gapThemes(map, usable as never, "angles")[0]).toBe("liars");
  });
});

describe("progress", () => {
  it("tracks test habits per week", () => {
    const xs = [
      ...many(5, { test: true, tier: "warm-up", correct: true }),
      ...many(5, { test: true, tier: "warm-up", correct: false, choice: "B" }),
      ...many(5, { timeMs: 200_000 }),
    ].map((a) => ({ ...a, week: "2026-12-14" }));
    const [w] = habits(xs, ["2026-12-14"]);
    expect(w).toMatchObject({ warmUp: 50, traps: 100, stalls: 33, blanks: 0 });
  });
  it("estimates a paper score from test answers only", () => {
    expect(estimate(many(10, { test: true }), NOW)).toBeNull();
    const e = estimate([...many(12, { test: true, tier: "warm-up" }), ...many(12, { test: true, tier: "core", correct: false, choice: "C" })], NOW)!;
    expect(e.mid).toBeGreaterThan(40);
    expect(e.low).toBeLessThanOrEqual(e.mid);
    expect(e.high).toBeLessThanOrEqual(150);
  });
});

describe("ask AI", () => {
  it("sends only the question, never who asks", () => {
    const p = askAiPrompt({ paper: "wizBRAIN", year: 2024, number: 7, answer: "C", text: "x".repeat(900) });
    expect(p).toContain("wizBRAIN 2024, question 7");
    expect(p).toContain("The right answer is C");
    expect(p.length).toBeLessThan(1200);
  });
});

describe("plan API", () => {
  async function world() {
    const ctx = await makeApp();
    const parent = await setupParent(ctx.app);
    const miraId: number = (await addStudent(ctx.app, parent, "Mira", "1234")).json().id;
    const mira = cookieFrom(await ctx.app.inject({ method: "POST", url: "/api/auth/login", payload: { profileId: miraId, pin: "1234" } }));
    return { ...ctx, parent, miraId, mira };
  }

  it("is only there when wizBRAIN is on", async () => {
    const { app, mira } = await world();
    expect((await app.inject({ url: "/api/plan", headers: { cookie: mira } })).statusCode).toBe(403);
  });

  it("starts the next session, moves on after it, and stops at two a day", async () => {
    const { app, mira, parent, miraId } = await world();
    await app.inject({ method: "PUT", url: `/api/profiles/${miraId}/olympiad`, headers: { cookie: parent }, payload: { contests: ["kangaroo", "brain"] } });
    const view = (await app.inject({ url: "/api/plan", headers: { cookie: mira } })).json();
    expect(view.next).toMatchObject({ slot: 1, kind: "gap" });
    expect(view.themes.length).toBeGreaterThan(10);

    const done = async () => {
      const r = await app.inject({ method: "POST", url: "/api/plan/start", headers: { cookie: mira } });
      expect(r.statusCode).toBe(201);
      const id = r.json().id;
      const st = (await app.inject({ url: `/api/sessions/${id}`, headers: { cookie: mira } })).json();
      expect(st.settings.plan).toMatchObject({ cycle: 1 });
      expect(st.settings.contest).toBe("brain");
      // An open session blocks a new one.
      expect((await app.inject({ method: "POST", url: "/api/plan/start", headers: { cookie: mira } })).statusCode).toBe(409);
      await app.inject({ method: "POST", url: `/api/sessions/${id}/answers`, headers: { cookie: mira }, payload: { position: 1, choice: "A", timeMs: 30_000 } });
      await app.inject({ method: "POST", url: `/api/sessions/${id}/finish`, headers: { cookie: mira } });
      return id;
    };
    const first = await done();
    const res = (await app.inject({ url: `/api/sessions/${first}/results`, headers: { cookie: mira } })).json();
    expect(res.plan).toMatchObject({ slot: 1, kind: "gap" });

    const after = (await app.inject({ url: "/api/plan", headers: { cookie: mira } })).json();
    expect(after.next).toMatchObject({ slot: 2, kind: "sprint" });
    expect(after.slots[0]).toMatchObject({ done: true });
    await done();
    const limit = (await app.inject({ url: "/api/plan", headers: { cookie: mira } })).json();
    expect(limit.next).toBeNull();
    expect(limit.doneToday).toBe(2);
    expect((await app.inject({ method: "POST", url: "/api/plan/start", headers: { cookie: mira } })).statusCode).toBe(409);

    // The admin can look, but not start.
    const asAdmin = await app.inject({ url: `/api/plan?profileId=${miraId}`, headers: { cookie: parent } });
    expect(asAdmin.json().nickname).toBe("Mira");
    expect((await app.inject({ method: "POST", url: "/api/plan/start", headers: { cookie: parent } })).statusCode).toBe(403);
  });

  it("lets the admin switch Ask AI on per student", async () => {
    const { app, mira, parent, miraId } = await world();
    expect((await app.inject({ url: "/api/me", headers: { cookie: mira } })).json().askAi).toBe(false);
    expect((await app.inject({ method: "PATCH", url: `/api/profiles/${miraId}`, headers: { cookie: parent }, payload: { askAi: true } })).statusCode).toBe(200);
    expect((await app.inject({ url: "/api/me", headers: { cookie: mira } })).json().askAi).toBe(true);
    expect((await app.inject({ method: "PATCH", url: `/api/profiles/${miraId}`, headers: { cookie: mira }, payload: { askAi: false } })).statusCode).toBe(403);
  });
});
