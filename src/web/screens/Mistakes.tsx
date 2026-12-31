import { useEffect, useState } from "react";
import type { MistakeItem } from "../../shared/quest";
import { api, messageOf } from "../api";
import { go } from "../format";
import { track } from "../usage";

const when = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** Every wizBRAIN question she got wrong or skipped the last time she tried it, grouped by theme. */
export function Mistakes() {
  const [list, setList] = useState<MistakeItem[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    api.get<MistakeItem[]>("/api/quest/mistakes").then(setList, (e) => setError(messageOf(e)));
  }, []);

  const retry = async (ids?: string[]) => {
    setBusy(true);
    setError("");
    track("mistakes_retry");
    try {
      const r = await api.post<{ id: number }>("/api/quest/retry", ids ? { questionIds: ids } : {});
      go(`#/quiz/${r.id}`);
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  };

  if (!list) return error ? <p className="message">{error}</p> : <p className="muted">Loading…</p>;

  const groups = new Map<string, MistakeItem[]>();
  for (const m of list) groups.set(m.themeName, [...(groups.get(m.themeName) ?? []), m]);
  const sorted = [...groups].sort((a, b) => b[1].length - a[1].length);

  return (
    <div className="stack">
      <header>
        <h1>Mistakes</h1>
        <p className="muted">Questions you got wrong or skipped the last time you tried them. Get one right and it leaves the list.</p>
      </header>
      {error && (
        <p className="message" role="alert">
          {error}
        </p>
      )}
      {list.length === 0 ? (
        <section className="panel">
          <p>🎉 Nothing here. Every question you've tried, you got right the last time!</p>
        </section>
      ) : (
        <>
          <div className="row">
            <button type="button" className="btn primary" disabled={busy} onClick={() => void retry()}>
              Retry {Math.min(15, list.length)} of {list.length}
            </button>
            <span className="muted small-line">Newest first, up to 15 at a time. Hints are on.</span>
          </div>
          {sorted.map(([name, items]) => (
            <section key={name} className="panel stack">
              <div className="row spread">
                <h2>
                  {name} <span className="muted">({items.length})</span>
                </h2>
                <button type="button" className="btn small" disabled={busy} onClick={() => void retry(items.map((m) => m.questionId))}>
                  Retry these
                </button>
              </div>
              <ul className="mistake-list">
                {items.map((m) => (
                  <li key={m.questionId}>
                    <button type="button" className="mistake-row" aria-expanded={open === m.questionId} onClick={() => setOpen(open === m.questionId ? null : m.questionId)}>
                      <strong>
                        {m.year} · Q{m.number}
                      </strong>
                      <span className={m.choice ? "wrong-tag" : "skip-tag"}>{m.choice ? `picked ${m.choice}` : "skipped"}</span>
                      <span className="muted small-line">{when(m.answeredAt)}</span>
                    </button>
                    {open === m.questionId && (
                      <div className="stack">
                        <img className="q-image" src={m.imageUrl} alt={`wizBRAIN ${m.year} question ${m.number}`} loading="lazy" />
                        <button type="button" className="btn small" disabled={busy} onClick={() => void retry([m.questionId])}>
                          Retry this one
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
