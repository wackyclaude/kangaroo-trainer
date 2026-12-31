import { describe, expect, it } from "vitest";
import { streakOf } from "../src/server/quest/store.js";
import { levelOf } from "../src/shared/quest.js";
import { BOOSTS } from "../src/shared/boosts.js";
import { foldNet, roundTo180 } from "../src/web/boost/widgets.js";
import { aiTools } from "../src/web/components/AskAi.js";
import { addStudent, cookieFrom, makeApp, setupParent } from "./helpers.js";
import type { Me } from "../src/shared/types.js";

describe("streak", () => {
  it("counts days in a row, skips weekends, and forgives one weekday a week", () => {
    // 2026-12-28 is a Monday.
    const days = (xs: string[]) => new Set(xs);
    expect(streakOf(days(["2026-12-30", "2026-12-31"]), "2026-12-31").days).toBe(2);
    // Not practised yet today: yesterday's streak still counts.
    expect(streakOf(days(["2026-12-30"]), "2026-12-31").days).toBe(1);
    // Friday then Monday: the weekend doesn't break it.
    expect(streakOf(days(["2026-12-25", "2026-12-28"]), "2026-12-28").days).toBe(2);
    // One missed Tuesday is frozen; a second missed weekday that week breaks it.
    const one = streakOf(days(["2026-12-28", "2026-12-30"]), "2026-12-30");
    expect(one).toEqual({ days: 2, freezeUsed: true });
    expect(streakOf(days(["2026-12-28", "2026-12-31"]), "2026-12-31").days).toBe(1);
  });
});

describe("levels", () => {
  it("grows with stars", () => {
    expect(levelOf(0)).toMatchObject({ level: 1, name: "Rookie", from: 0, to: 40 });
    expect(levelOf(130)).toMatchObject({ level: 3, name: "Puzzler", from: 120, to: 240 });
    expect(levelOf(99_999).name).toBe("Legend");
  });
});

describe("boosts", () => {
  it("has well-formed content", () => {
    for (const b of Object.values(BOOSTS)) {
      expect(b!.idea.length).toBeGreaterThanOrEqual(3);
      for (const c of b!.check) expect(c.answer).toBeLessThan(c.choices.length);
    }
    expect(Object.keys(BOOSTS).length).toBe(8);
  });
  it("folds nets like a real cube", () => {
    const cross = foldNet(["2,1", "1,2", "2,2", "3,2", "2,3", "2,4"])!;
    // The tail under the cross lands opposite the centre.
    expect(Math.floor(cross.get("2,2")! / 2)).toBe(Math.floor(cross.get("2,4")! / 2));
    expect(foldNet(["0,0", "1,0", "2,0", "0,1", "1,1", "2,1"])).toBeNull();
    expect(foldNet(["0,0", "1,0"])).toBeNull();
    // Row of four: 1st and 3rd are opposite.
    const row = foldNet(["0,1", "1,1", "2,1", "3,1", "1,0", "1,2"])!;
    expect(Math.floor(row.get("0,1")! / 2)).toBe(Math.floor(row.get("2,1")! / 2));
  });
  it("rounds triangle angles to exactly 180", () => {
    expect(roundTo180([59.6, 60.2, 60.2]).reduce((a, b) => a + b)).toBe(180);
  });
});

describe("AI tools by age", () => {
  const me = (o: Partial<Me>) => ({ role: "student", askAi: true, birthYear: 2015, ...o }) as Me;
  it("keeps under-13s to Gemini, never gives students Claude", () => {
    expect(aiTools(me({}))).toEqual({ gemini: true, chatgpt: false, claude: false });
    expect(aiTools(me({ birthYear: 2012 }))).toEqual({ gemini: true, chatgpt: true, claude: false });
    expect(aiTools(me({ birthYear: null }))).toMatchObject({ chatgpt: false });
    expect(aiTools(me({ askAi: false, birthYear: 2012 }))).toEqual({ gemini: false, chatgpt: false, claude: false });
    expect(aiTools(me({ role: "parent" }))).toMatchObject({ claude: true });
  });
});

describe("quest API", () => {
  it("is switched on per student and builds a mission, mistakes and boosts", async () => {
    const { app } = await makeApp();
    const parent = await setupParent(app);
    const id: number = (await addStudent(app, parent, "Wren", "1234")).json().id;
    const kid = cookieFrom(await app.inject({ method: "POST", url: "/api/auth/login", payload: { profileId: id, pin: "1234" } }));
    await app.inject({ method: "PUT", url: `/api/profiles/${id}/olympiad`, headers: { cookie: parent }, payload: { contests: ["kangaroo", "brain"] } });
    expect((await app.inject({ url: "/api/me", headers: { cookie: kid } })).json().quest).toBe(false);
    await app.inject({ method: "PATCH", url: `/api/profiles/${id}`, headers: { cookie: parent }, payload: { quest: true } });
    expect((await app.inject({ url: "/api/me", headers: { cookie: kid } })).json().quest).toBe(true);

    const v = (await app.inject({ url: "/api/quest", headers: { cookie: kid } })).json();
    expect(v.level.level).toBe(1);
    expect(v.mission.steps.length).toBeGreaterThan(0);
    expect(v.boosts.length).toBe(8);
    expect(v.mistakes).toBe(0);

    // Answer one question wrong in a quiz: it shows up in Mistakes, and can be retried.
    const s = (await app.inject({ method: "POST", url: "/api/sessions", headers: { cookie: kid }, payload: { mode: "paper", paperYear: 2026, help: "practice", timed: false, contest: "brain" } })).json();
    const st = (await app.inject({ url: `/api/sessions/${s.id}`, headers: { cookie: kid } })).json();
    const q1 = st.questions[0];
    const wrong = "ABCDE".split("").find((c) => c !== "A")!;
    await app.inject({ method: "POST", url: `/api/sessions/${s.id}/answers`, headers: { cookie: kid }, payload: { position: q1.position, choice: wrong, timeMs: 1000 } });
    await app.inject({ method: "POST", url: `/api/sessions/${s.id}/finish`, headers: { cookie: kid }, payload: {} });
    const list = (await app.inject({ url: "/api/quest/mistakes", headers: { cookie: kid } })).json();
    const right = (await app.inject({ url: `/api/sessions/${s.id}/results`, headers: { cookie: kid } })).json().rows[0].correct;
    expect(list.length).toBe(right ? 0 : 1);
    if (!right) {
      const r = await app.inject({ method: "POST", url: "/api/quest/retry", headers: { cookie: kid }, payload: {} });
      expect(r.statusCode).toBe(201);
    }

    // Boost: practice questions, then the quick check is recorded.
    const theme = v.boosts[0].theme;
    const bp = await app.inject({ method: "POST", url: `/api/quest/boost/${theme}/practice`, headers: { cookie: kid }, payload: {} });
    expect([201, 404]).toContain(bp.statusCode);
    expect((await app.inject({ method: "POST", url: `/api/quest/boost/${theme}/done`, headers: { cookie: kid }, payload: { right: 3, of: 3 } })).statusCode).toBe(200);
    expect((await app.inject({ method: "POST", url: `/api/quest/boost/${theme}/done`, headers: { cookie: kid }, payload: { right: 4, of: 3 } })).statusCode).toBe(400);
    const after = (await app.inject({ url: "/api/quest", headers: { cookie: kid } })).json();
    expect(after.boosts.find((b: { theme: string }) => b.theme === theme).best).toBe("3/3");

    // The admin can read, not act.
    expect((await app.inject({ url: `/api/quest?profileId=${id}`, headers: { cookie: parent } })).statusCode).toBe(200);
    expect((await app.inject({ method: "POST", url: "/api/quest/retry", headers: { cookie: parent }, payload: {} })).statusCode).toBe(400);
  });
});
