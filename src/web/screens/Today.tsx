import { useEffect, useState } from "react";
import type { Me } from "../../shared/types";
import type { MissionStep, QuestView } from "../../shared/quest";
import { api, messageOf } from "../api";
import { go } from "../format";
import { setContestFor } from "../contest";
import { track } from "../usage";
import { Mascot } from "../components/Mascot";
import { setBoostStep } from "./Boost";

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};

/** Today: one mission, one big button. Everything else lives in the other tabs. */
export function Today({ me }: { me: Me }) {
  const [v, setV] = useState<QuestView | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setContestFor(me.id, "brain");
    api.get<QuestView>("/api/quest").then(setV, (e) => setError(messageOf(e)));
  }, [me.id]);

  const run = async (s: MissionStep) => {
    setBusy(true);
    setError("");
    track("mission_start");
    try {
      if (s.kind === "boost" && s.theme) {
        setBoostStep(s.theme, 0);
        go(`#/boost/${s.theme}`);
        return;
      }
      if (s.kind === "session") go(`#/quiz/${(await api.post<{ id: number }>("/api/plan/start")).id}`);
      else if (s.kind === "paper" && s.paperYear) go(`#/quiz/${(await api.post<{ id: number }>("/api/sessions", { mode: "paper", paperYear: s.paperYear, help: "test", timed: true, contest: "brain" })).id}`);
      else if (s.kind === "mistakes") go(`#/quiz/${(await api.post<{ id: number }>("/api/quest/retry", {})).id}`);
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  };

  if (!v) return error ? <p className="message">{error}</p> : <p className="muted">Getting today's mission ready…</p>;

  const next = v.mission.steps.find((s) => !s.done) ?? null;
  const c = v.contest;
  const lvl = v.level;
  const pct = Math.min(100, Math.round(((lvl.stars - lvl.from) / Math.max(1, lvl.to - lvl.from)) * 100));
  const suggested = v.boosts.filter((b) => b.suggested).slice(0, 2);

  return (
    <div className="stack today">
      <header className="today-head">
        <div>
          <h1>
            {greeting()}, {v.nickname}!
          </h1>
          <p className="muted">{c.phase === "countdown" ? `${c.daysLeft} day${c.daysLeft === 1 ? "" : "s"} to wizBRAIN.` : c.phase === "today" ? "It's contest day. You've got this!" : "Keep your skills sharp."}</p>
        </div>
        <div className="today-stats" aria-label="Your progress">
          <span title={v.streak.freezeUsed ? "A missed day this week was saved by your streak freeze" : "Days in a row (weekends never break it)"}>
            🔥 <strong>{v.streak.days}</strong> day{v.streak.days === 1 ? "" : "s"}
            {v.streak.freezeUsed && v.streak.days > 0 && " 🧊"}
          </span>
          <span title={`${lvl.stars} stars`}>
            ⭐ Level {lvl.level} · <strong>{lvl.name}</strong>
          </span>
          <a href="#/badges">🏅 Badges</a>
        </div>
      </header>
      <div className="level-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${lvl.to - lvl.stars} stars to the next level`}>
        <span style={{ width: `${pct}%` }} />
      </div>
      <p className="muted small-line">{lvl.to - lvl.stars} stars to the next level.</p>

      {error && (
        <p className="message" role="alert">
          {error}
        </p>
      )}

      <section className="panel stack mission" aria-labelledby="mission">
        <div className="mission-top">
          <Mascot mood={v.mission.complete ? "cheer" : "wave"} size={80} />
          <div>
            <p className="eyebrow">Today's mission</p>
            <h2 id="mission">{v.open ? "Carry on where you left off" : v.mission.rest ? "Rest day 😎" : v.mission.complete ? "Mission complete! 🎉" : next?.title}</h2>
            {!v.open && next && <p>{next.detail}</p>}
            {v.mission.rest && <p>All 5 sessions done this week. Recharge, or do a bonus below.</p>}
            {v.mission.complete && !v.mission.rest && <p>Great work. Your plan has updated for tomorrow.</p>}
          </div>
        </div>

        {v.mission.steps.length > 0 && (
          <ol className="mission-steps">
            {v.mission.steps.map((s, i) => (
              <li key={i} className={s.done ? "done" : s === next ? "now" : ""}>
                <span className="tick" aria-hidden="true">
                  {s.done ? "✓" : i + 1}
                </span>
                <span>
                  <strong>{s.title}</strong> <span className="muted">· {s.minutes} min</span>
                </span>
              </li>
            ))}
          </ol>
        )}

        {v.open ? (
          <button type="button" className="btn primary play" onClick={() => go(`#/quiz/${v.open!.sessionId}`)}>
            Carry on: {v.open.title}
          </button>
        ) : next ? (
          <button type="button" className="btn primary play" disabled={busy} onClick={() => void run(next)}>
            {next.kind === "boost" ? "Start the Boost" : next.kind === "paper" ? "Start the paper" : "Start"} ▶
          </button>
        ) : v.mission.bonus ? (
          <button type="button" className="btn play" disabled={busy} onClick={() => void run(v.mission.bonus!)}>
            {v.mission.bonus.title}
          </button>
        ) : null}
        {!v.open && !next && v.mission.bonus && <p className="muted small-line">{v.mission.bonus.detail}</p>}
      </section>

      <div className="today-cards">
        <section className="panel stack">
          <h2>This week</h2>
          <div className="week-dots" aria-label={`${v.week.sessions} of ${v.week.goal} sessions`}>
            {Array.from({ length: v.week.goal }, (_, i) => (
              <span key={i} className={i < v.week.sessions ? "on" : ""} />
            ))}
            <span className={`paper${v.week.paper ? " on" : ""}`} title="This week's paper">
              📝
            </span>
          </div>
          <p className="muted small-line">
            {v.week.sessions}/{v.week.goal} sessions · paper {v.week.paper ? "done ✓" : "on Saturday"}
          </p>
        </section>
        <section className="panel stack">
          <h2>Mistakes to fix</h2>
          <p>
            <strong>{v.mistakes}</strong> question{v.mistakes === 1 ? "" : "s"} you got wrong or skipped last time.
          </p>
          <button type="button" className="btn small" onClick={() => go("#/fix")}>
            See them
          </button>
        </section>
      </div>

      {suggested.length > 0 && (
        <section className="panel stack">
          <h2>Boosts for you</h2>
          <ul className="boost-cards">
            {suggested.map((b) => (
              <li key={b.theme}>
                <button type="button" className="boost-card" onClick={() => go(`#/boost/${b.theme}`)}>
                  <strong>{b.title}</strong>
                  <span>{b.name}</span>
                  <span className="muted small-line">
                    ~{b.perPaper} per paper{b.mistakes ? ` · fixes ${b.mistakes} of your mistakes` : ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="btn quiet small" onClick={() => go("#/report")}>
            All Boosts and your report
          </button>
        </section>
      )}
    </div>
  );
}
