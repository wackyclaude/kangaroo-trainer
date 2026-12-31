import { useEffect, useState } from "react";
import {
  LABEL_NAMES,
  THEME_LABELS,
  type PlanView,
  type ThemeStat,
  type TrapQuestion,
} from "../../shared/plan";
import { THEMES } from "../../shared/themes";
import { THEME_TIPS, TOOLKITS } from "../../shared/toolkits";
import { CHOICES } from "../../shared/types";
import { api, messageOf } from "../api";
import { go } from "../format";
import { useContest } from "../contest";
import { track } from "../usage";

const dateText = (key: string) =>
  new Date(`${key}T12:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

/** "My plan": a prescriptive wizBRAIN plan. Students follow it; the admin (profileId set) looks at it. */
export function Plan({
  profileId,
  report = false,
  children,
}: {
  profileId?: number;
  report?: boolean;
  children?: import("react").ReactNode;
}) {
  const admin = profileId !== undefined;
  const [view, setView] = useState<PlanView | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [, setContest] = useContest();

  useEffect(() => {
    api
      .get<PlanView>(admin ? `/api/plan?profileId=${profileId}` : "/api/plan")
      .then(setView, (e) => setError(messageOf(e)));
  }, [admin, profileId]);

  const start = async () => {
    setBusy(true);
    setError("");
    track("plan_start");
    try {
      const r = await api.post<{ id: number }>("/api/plan/start");
      go(`#/quiz/${r.id}`);
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  };

  const startPaper = async (year: number) => {
    setBusy(true);
    track("plan_paper");
    try {
      const r = await api.post<{ id: number }>("/api/sessions", {
        mode: "paper",
        paperYear: year,
        help: "test",
        timed: true,
        contest: "brain",
      });
      go(`#/quiz/${r.id}`);
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  };

  if (!view)
    return (
      <div className="stack">
        {admin && <BackToAdmin />}
        {error ? (
          <p className="message">{error}</p>
        ) : (
          <p className="muted">Loading your plan…</p>
        )}
      </div>
    );

  const c = view.contest;
  const next = view.next;
  const toolkit = next?.theme ? TOOLKITS[next.theme] : undefined;

  return (
    <div className="stack plan">
      {admin && <BackToAdmin />}
      <header className="plan-head">
        <h1>
          {admin
            ? `${view.nickname}: wizBRAIN plan`
            : report
              ? "My report"
              : "My wizBRAIN plan"}
        </h1>
        <p className="muted">
          {c.phase === "countdown"
            ? `${c.daysLeft} day${c.daysLeft === 1 ? "" : "s"} to the contest (${dateText(c.date)}).`
            : c.phase === "today"
              ? "Contest day. Good luck!"
              : "The contest date has passed. Keep practising for next time."}{" "}
          5 sessions a week + 1 paper. The plan updates after every session.
        </p>
        {view.taper && (
          <p className="message">
            Last week before the contest: light review only, no new topics.
            Sleep well!
          </p>
        )}
      </header>

      {error && (
        <p className="message" role="alert">
          {error}
        </p>
      )}

      {!report && (
        <section
          className="panel stack plan-today"
          aria-labelledby="plan-today"
        >
          <div className="plan-slots" aria-label={`Week ${view.cycle}`}>
            {view.slots.map((s) => (
              <span
                key={s.slot}
                className={`plan-slot${s.done ? " done" : ""}${next?.slot === s.slot ? " now" : ""}`}
                title={s.title}
              >
                <strong>{s.done ? "✓" : s.slot}</strong>
                <span>{s.done ? s.result : shortKind(s.kind)}</span>
              </span>
            ))}
          </div>
          <p className="muted small-line">
            Week {view.cycle} · this calendar week: {view.thisWeek} of 5
            sessions · today: {view.doneToday} of {view.limitToday}
          </p>

          {view.open ? (
            <>
              <h2 id="plan-today">Carry on: {view.open.title}</h2>
              {!admin && (
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => go(`#/quiz/${view.open!.sessionId}`)}
                >
                  Carry on
                </button>
              )}
            </>
          ) : next ? (
            <>
              <p className="eyebrow">
                Next: session {next.slot} of 5 · about {next.minutes} minutes
              </p>
              <h2 id="plan-today">{next.title}</h2>
              <p>{next.why}</p>
              <p className="plan-aim">
                <strong>Aim:</strong> {next.aim}
              </p>
              <ol className="plan-steps">
                {next.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
              {next.kind === "gap" &&
                next.theme &&
                (toolkit ? (
                  <ToolkitCard theme={next.theme} />
                ) : (
                  <p className="hint">Tip: {THEME_TIPS[next.theme]}</p>
                ))}
              {!admin && (
                <button
                  type="button"
                  className="btn primary"
                  disabled={busy}
                  onClick={() => void start()}
                >
                  Start session {next.slot}
                </button>
              )}
            </>
          ) : (
            <>
              <h2 id="plan-today">Done for today ✓</h2>
              <p className="muted">
                Two sessions a day is the most. The next one is waiting for you
                tomorrow.
              </p>
            </>
          )}
        </section>
      )}

      {!admin && !report && view.wrapUp && (
        <TrapCheck
          sessionId={view.wrapUp.sessionId}
          theme={view.wrapUp.theme}
        />
      )}

      {children}

      {!report && (
        <section className="panel stack" aria-labelledby="plan-paper">
          <h2 id="plan-paper">This week's paper</h2>
          {view.paper.done ? (
            <>
              <p>
                ✓ Done: wizBRAIN {view.paper.done.year},{" "}
                <strong>{view.paper.done.score} / 150</strong>.
              </p>
              {!admin && (
                <div className="row">
                  <button
                    type="button"
                    className="btn"
                    onClick={() =>
                      go(`#/results/${view.paper.done!.sessionId}`)
                    }
                  >
                    See the paper
                  </button>
                  <button
                    type="button"
                    className="btn quiet"
                    onClick={() => {
                      setContest("brain");
                      go("#/mistakes");
                    }}
                  >
                    Fix my mistakes
                  </button>
                </div>
              )}
            </>
          ) : view.paper.year ? (
            <>
              <p>
                <strong>wizBRAIN {view.paper.year}</strong> · 30 questions · 75
                minutes in one go. {view.paper.why}
              </p>
              <p className="muted">
                Best at the weekend, at the time of day of the real contest.
                Afterwards: Fix my mistakes.
              </p>
              {!admin && (
                <button
                  type="button"
                  className="btn primary"
                  disabled={busy}
                  onClick={() => void startPaper(view.paper.year!)}
                >
                  Start the {view.paper.year} paper
                </button>
              )}
            </>
          ) : (
            <p className="muted">
              You've done every paper. Pick your lowest one again under Full
              paper.
            </p>
          )}
          {view.paper.reserved.length > 0 && (
            <p className="muted small-line">
              Kept back for papers (never in sessions):{" "}
              {view.paper.reserved.join(", ")}.
            </p>
          )}
        </section>
      )}

      <Changes view={view} />
      <ThemeMap themes={view.themes} />
      <ProgressPanel view={view} />
    </div>
  );
}

const shortKind = (k: string) =>
  ({
    gap: "Gap",
    sprint: "Sprint",
    push: "Push",
    checkin: "Check-in",
    review: "Review",
  })[k] ?? k;

function BackToAdmin() {
  return (
    <div className="row">
      <button type="button" className="btn quiet" onClick={() => go("#/")}>
        ← Admin corner
      </button>
    </div>
  );
}

function ToolkitCard({ theme }: { theme: keyof typeof THEMES }) {
  const t = TOOLKITS[theme]!;
  const [shown, setShown] = useState(1);
  return (
    <details className="toolkit" open>
      <summary>Toolkit: {THEMES[theme]} (read this first)</summary>
      <h3>The big idea</h3>
      <ul>
        {t.idea.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
      <h3>Worked example</h3>
      <p>{t.example.question}</p>
      <ol className="plan-steps">
        {t.example.steps.slice(0, shown).map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      {shown < t.example.steps.length && (
        <button
          type="button"
          className="btn small"
          onClick={() => setShown((n) => n + 1)}
        >
          Try it first, then show step {shown + 1}
        </button>
      )}
      <h3>Watch out</h3>
      <ul>
        {t.traps.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
    </details>
  );
}

/** Wrap-up: one question where many pupils fell for the same wrong answer. Spot it. */
function TrapCheck({
  sessionId,
  theme,
}: {
  sessionId: number;
  theme: keyof typeof THEMES | null;
}) {
  const key = `kt.trap.${sessionId}`;
  const [done, setDone] = useState(() => {
    try {
      return window.localStorage.getItem(key) === "1";
    } catch {
      return false;
    }
  });
  const [q, setQ] = useState<TrapQuestion | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  useEffect(() => {
    if (!done)
      api
        .get<TrapQuestion>(`/api/plan/trap${theme ? `?theme=${theme}` : ""}`)
        .then(setQ, () => undefined);
  }, [done, theme]);
  if (done || !q) return null;
  const finish = () => {
    try {
      window.localStorage.setItem(key, "1");
    } catch {
      /* ignore */
    }
    setDone(true);
  };
  return (
    <section className="panel stack" aria-labelledby="plan-trap">
      <h2 id="plan-trap">Wrap-up: spot the trap</h2>
      <p>
        Lots of pupils picked the same wrong answer here. Which one do you think
        it was? Don't solve it fully: look for the tempting answer.
      </p>
      <img className="q-image" src={q.imageUrl} alt={q.label} />
      <div className="row" role="group" aria-label="Pick the trap">
        {CHOICES.filter((c) => c !== q.answer).map((c) => (
          <button
            key={c}
            type="button"
            className={`btn${pick === c ? " primary" : ""}`}
            disabled={pick !== null}
            onClick={() => setPick(c)}
          >
            {c}
          </button>
        ))}
      </div>
      {pick && (
        <div className="feedback" role="status">
          <p>
            {pick === q.trap ? "Spotted it! " : `Not this time. `}
            The trap was <strong>{q.trap}</strong>: {q.trapPct}% of pupils
            picked it. The right answer is <strong>{q.answer}</strong> (
            {q.rightPct}% got it).
          </p>
          <p className="muted">
            In a test, when an answer jumps out at you, check it once more
            before you pick it.
          </p>
          <button type="button" className="btn small" onClick={finish}>
            Done
          </button>
        </div>
      )}
    </section>
  );
}

function Changes({ view }: { view: PlanView }) {
  const { up, down } = view.since;
  const reg = view.regressions;
  if (!view.since.yesterday && reg.length === 0) return null;
  return (
    <section className="panel stack" aria-labelledby="plan-changes">
      <h2 id="plan-changes">Since yesterday</h2>
      {reg.length > 0 && (
        <p className="message">
          ⚠ Going backwards: {reg.map((t) => THEMES[t]).join(", ")} dropped at
          two check-ins in a row. The plan has added a refresher.
        </p>
      )}
      {up.length === 0 && down.length === 0 ? (
        <p className="muted">No big changes. Keep going.</p>
      ) : (
        <ul className="plan-changes">
          {up.map((t) => (
            <li key={t} className="up">
              ↑ {THEMES[t]}
            </li>
          ))}
          {down.map((t) => (
            <li key={t} className="down">
              ↓ {THEMES[t]}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Arrow({ n }: { n: number | null }) {
  if (n === null || Math.abs(n) < 5) return null;
  return (
    <span
      className={`plan-arrow ${n > 0 ? "up" : "down"}`}
      title="Since the last check-in"
    >
      {n > 0 ? "↑" : "↓"} {Math.abs(n)}
    </span>
  );
}

function ThemeMap({ themes }: { themes: ThemeStat[] }) {
  return (
    <section className="panel stack" aria-labelledby="plan-map">
      <h2 id="plan-map">Your theme map</h2>
      <p className="muted small-line">
        % right recently (newer answers count more) · arrows: change since the
        last check-in · per paper: how often the theme comes up.
      </p>
      {THEME_LABELS.map((label) => {
        const xs = themes
          .filter((s) => s.label === label)
          .sort((a, b) => b.perPaper - a.perPaper);
        if (xs.length === 0) return null;
        return (
          <details
            key={label}
            className={`plan-group ${label}`}
            open={label !== "new"}
          >
            <summary>
              <h3>
                {LABEL_NAMES[label]} ({xs.length})
              </h3>
            </summary>
            <ul className="plan-themes">
              {xs.map((s) => (
                <li key={s.theme}>
                  <span className="plan-theme-name">
                    {s.name}
                    {s.stretch && <span className="tag">stretch</span>}
                    {s.regression && <span className="tag warn">dropping</span>}
                  </span>
                  <span className="bar" aria-hidden="true">
                    <span
                      className="bar-fill"
                      style={{ width: `${s.acc ?? 0}%` }}
                    />
                  </span>
                  <span className="plan-num">
                    {s.acc === null ? "–" : `${s.acc}%`}{" "}
                    <Arrow n={s.weekChange} />
                  </span>
                  <span className="muted plan-why">
                    {s.why} {s.perPaper > 0 ? `~${s.perPaper} per paper.` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        );
      })}
    </section>
  );
}

function ProgressPanel({ view }: { view: PlanView }) {
  const max = Math.max(10, ...view.checkins.map((c) => c.of));
  const h = view.habits;
  const row = (
    label: string,
    key: "warmUp" | "traps" | "stalls" | "blanks",
    good: "up" | "down",
    hint: string,
  ) => (
    <tr>
      <th scope="row">
        {label}
        <span className="muted small-line"> {hint}</span>
      </th>
      {h.map((w, i) => {
        const v = w[key];
        const prev =
          h
            .slice(0, i)
            .reverse()
            .find((x) => x[key] !== null)?.[key] ?? null;
        const better =
          v !== null && prev !== null && (good === "up" ? v > prev : v < prev);
        const worse =
          v !== null && prev !== null && (good === "up" ? v < prev : v > prev);
        return (
          <td
            key={w.week}
            className={better ? "up" : worse ? "down" : undefined}
          >
            {v === null ? "·" : `${v}%`}
          </td>
        );
      })}
    </tr>
  );
  return (
    <section className="panel stack" aria-labelledby="plan-progress">
      <h2 id="plan-progress">Progress</h2>
      <div className="plan-score">
        {view.estimate ? (
          <p>
            Likely paper score now: <strong>{view.estimate.mid}</strong> / 150{" "}
            <span className="muted">
              (between {view.estimate.low} and {view.estimate.high}, from{" "}
              {view.estimate.answers} test answers in the last 4 weeks)
            </span>
          </p>
        ) : (
          <p className="muted">
            A score estimate appears after about 15 test answers (sprints,
            check-ins and papers).
          </p>
        )}
        <p className="muted small-line">
          {view.lastPaper
            ? `Last paper: ${view.lastPaper.score} / 150 (${view.lastPaper.year}). `
            : ""}
          {view.average
            ? `Average ${view.average.group} pupil in ${view.average.year}: ${view.average.value}.`
            : ""}
        </p>
      </div>

      <h3>Weekly check-ins</h3>
      {view.checkins.length === 0 ? (
        <p className="muted">Your first check-in is session 5.</p>
      ) : (
        <ul className="plan-checkins">
          {view.checkins.map((c, i) => {
            const prev = view.checkins[i - 1];
            return (
              <li key={c.sessionId}>
                <span className="muted">{dateText(c.day)}</span>
                <span className="bar" aria-hidden="true">
                  <span
                    className="bar-fill"
                    style={{ width: `${(c.right / max) * 100}%` }}
                  />
                </span>
                <strong>
                  {c.right}/{c.of}
                </strong>
                {prev && c.right !== prev.right && (
                  <span
                    className={`plan-arrow ${c.right > prev.right ? "up" : "down"}`}
                  >
                    {c.right > prev.right ? "↑" : "↓"}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <h3>Test habits, week by week</h3>
      <div className="table-scroll">
        <table className="plan-habits">
          <thead>
            <tr>
              <th scope="col">Week of</th>
              {h.map((w) => (
                <th key={w.week} scope="col">
                  {dateText(w.week).replace(/^\w+ /, "")}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {row("Warm-ups right", "warmUp", "up", "(tests)")}
            {row("Fell for the trap", "traps", "down", "(of wrong answers)")}
            {row("Stuck over 2½ min", "stalls", "down", "")}
            {row("Left blank", "blanks", "down", "(tests)")}
          </tbody>
        </table>
      </div>
      <p className="muted small-line">
        Green: better than the week before. Red: worse. A dot: not enough
        answers that week.
      </p>
    </section>
  );
}
