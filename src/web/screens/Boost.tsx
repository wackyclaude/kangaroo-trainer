import { useContext, useState } from "react";
import { BOOSTS } from "../../shared/boosts";
import { THEMES, type Theme } from "../../shared/themes";
import { api, messageOf } from "../api";
import { MeContext } from "../contest";
import { go } from "../format";
import { track } from "../usage";
import { Widget } from "../boost/widgets";
import { AiLinks } from "../components/AskAi";
import { Mascot } from "../components/Mascot";

const STEPS = ["Big idea", "Play", "Example", "Your turn", "Quick check"] as const;

const stepKey = (theme: string) => `kt.boost.${theme}`;
export function setBoostStep(theme: string, step: number) {
  try {
    window.localStorage.setItem(stepKey(theme), String(step));
  } catch {
    /* ignore */
  }
}
function savedStep(theme: string): number {
  try {
    return Math.min(4, Math.max(0, Number(window.localStorage.getItem(stepKey(theme)) ?? 0) || 0));
  } catch {
    return 0;
  }
}

/** A Boost: a short interactive tutorial for one theme, in five steps. */
export function Boost({ theme }: { theme: Theme }) {
  const me = useContext(MeContext);
  const b = BOOSTS[theme];
  const student = me?.role === "student";
  const [step, setStepState] = useState(() => savedStep(theme));
  const [shown, setShown] = useState(1);
  const [answers, setAnswers] = useState<(number | null)[]>(() => (b ? b.check.map(() => null) : []));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [finished, setFinished] = useState(false);

  if (!b) return <p className="message">There's no Boost for {THEMES[theme] ?? "this theme"} yet.</p>;
  const setStep = (n: number) => {
    setStepState(n);
    setBoostStep(theme, n);
    window.scrollTo(0, 0);
  };
  const right = answers.filter((a, i) => a === b.check[i]!.answer).length;
  const allAnswered = answers.every((a) => a !== null);

  const practise = async () => {
    setBusy(true);
    setError("");
    try {
      const r = await api.post<{ id: number }>(`/api/quest/boost/${theme}/practice`);
      setBoostStep(theme, 4);
      go(`#/quiz/${r.id}`);
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  };
  const finish = async () => {
    setBusy(true);
    try {
      if (student) await api.post(`/api/quest/boost/${theme}/done`, { right, of: b.check.length });
      track("boost_done");
      setBoostStep(theme, 0);
      setFinished(true);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  if (finished)
    return (
      <div className="stack boost">
        <section className="panel stack boost-done">
          <div className="row">
            <Mascot mood="cheer" size={90} />
            <div>
              <p className="eyebrow">Boost complete</p>
              <h1>🏅 {b.title}</h1>
              <p>
                Quick check: <strong>
                  {right} / {b.check.length}
                </strong>
                . {right === b.check.length ? "Perfect! This theme just got stronger." : "Nice work. Read the explanations once more, then go for it."}
              </p>
            </div>
          </div>
          <AiLinks prompt={b.ask} label="Want more practice? Ask an AI tutor" />
          <button type="button" className="btn primary play" onClick={() => go("#/")}>
            Back to Today
          </button>
        </section>
      </div>
    );

  return (
    <div className="stack boost">
      <header>
        <p className="eyebrow">
          Boost · {THEMES[theme]} · about {b.minutes} minutes
        </p>
        <h1>{b.title}</h1>
        <ol className="boost-steps" aria-label="Steps">
          {STEPS.map((s, i) => (
            <li key={s} className={i < step ? "done" : i === step ? "now" : ""} aria-current={i === step ? "step" : undefined}>
              <span>{i < step ? "✓" : i + 1}</span> {s}
            </li>
          ))}
        </ol>
      </header>
      {error && (
        <p className="message" role="alert">
          {error}
        </p>
      )}

      <section className="panel stack">
        {step === 0 && (
          <>
            <h2>The big idea</h2>
            <ul className="boost-ideas">
              {b.idea.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
            <h3>Watch out</h3>
            <ul>
              {b.traps.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </>
        )}
        {step === 1 && (
          <>
            <h2>Play with it</h2>
            <p>{b.play.intro}</p>
            <Widget id={b.play.widget} />
          </>
        )}
        {step === 2 && (
          <>
            <h2>Worked example</h2>
            <p className="boost-question">{b.example.question}</p>
            <ol className="plan-steps">
              {b.example.steps.slice(0, shown).map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            {shown < b.example.steps.length && (
              <button type="button" className="btn small" onClick={() => setShown(shown + 1)}>
                Think first, then show step {shown + 1}
              </button>
            )}
          </>
        )}
        {step === 3 && (
          <>
            <h2>Your turn</h2>
            <p>3 real contest questions on {THEMES[theme].toLowerCase()}, easiest first. Hints and worked steps are on: use them!</p>
            {student ? (
              <button type="button" className="btn primary" disabled={busy} onClick={() => void practise()}>
                Start the 3 questions
              </button>
            ) : (
              <p className="muted">Students do 3 questions from the bank here.</p>
            )}
            <button type="button" className="btn quiet small" onClick={() => setStep(4)}>
              Skip to the quick check
            </button>
          </>
        )}
        {step === 4 && (
          <>
            <h2>Quick check</h2>
            {b.check.map((c, qi) => {
              const picked = answers[qi];
              return (
                <fieldset key={c.q} className="boost-check">
                  <legend>
                    {qi + 1}. {c.q}
                  </legend>
                  <div className="row">
                    {c.choices.map((ch, ci) => (
                      <button
                        key={ch}
                        type="button"
                        disabled={picked !== null}
                        className={`btn small${picked === ci ? (ci === c.answer ? " right" : " wrong") : picked !== null && ci === c.answer ? " right" : ""}`}
                        onClick={() => setAnswers(answers.map((a, i) => (i === qi ? ci : a)))}
                      >
                        {ch}
                      </button>
                    ))}
                  </div>
                  {picked !== null && (
                    <p className={picked === c.answer ? "good" : "muted"} role="status">
                      {picked === c.answer ? "✓ " : "Not quite. "}
                      {c.why}
                    </p>
                  )}
                </fieldset>
              );
            })}
          </>
        )}
      </section>

      {step < 3 && <AiLinks prompt={b.ask} label="Explain it another way" />}

      <div className="row boost-nav">
        {step > 0 && (
          <button type="button" className="btn quiet" onClick={() => setStep(step - 1)}>
            ← Back
          </button>
        )}
        {step < 3 && (
          <button type="button" className="btn primary" onClick={() => setStep(step + 1)}>
            Next: {STEPS[step + 1]}
          </button>
        )}
        {step === 4 && (
          <button type="button" className="btn primary" disabled={!allAnswered || busy} onClick={() => void finish()}>
            Finish the Boost
          </button>
        )}
      </div>
    </div>
  );
}
