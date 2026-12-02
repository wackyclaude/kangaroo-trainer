import { useEffect, useState } from "react";
import type { SessionListItem } from "../../shared/types";
import { api, messageOf } from "../api";
import { UsagePanel } from "../components/UsagePanel";
import { go, modeLabel, when } from "../format";

/** Admin: one student's history. How they use the app over time, and every quiz they started. */
export function History({ profileId }: { profileId: number }) {
  const [name, setName] = useState("");
  const [list, setList] = useState<SessionListItem[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api.get<{ id: number; nickname: string }[]>("/api/admin/profiles").then(
      (ps) => setName(ps.find((p) => p.id === profileId)?.nickname ?? "Student"),
      (e) => setError(messageOf(e)),
    );
    api.get<SessionListItem[]>(`/api/sessions?profileId=${profileId}&limit=50`).then(setList, (e) => setError(messageOf(e)));
  }, [profileId]);

  return (
    <div className="stack">
      <div className="row">
        <button type="button" className="btn quiet" onClick={() => go("#/")}>
          ← Admin corner
        </button>
      </div>
      <h1>{name ? `${name}: history` : "History"}</h1>
      {error && <p className="message">{error}</p>}
      <UsagePanel profileId={profileId} name={name || "they"} />
      <section className="panel stack">
        <h2>Quizzes and papers</h2>
        {list === null ? (
          <p className="muted">Loading…</p>
        ) : list.length === 0 ? (
          <p className="muted">No practice yet.</p>
        ) : (
          <ul className="recent">
            {list.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  className="recent-row"
                  disabled={!r.endedAt && r.delivery !== "paper"}
                  onClick={() => go(r.endedAt ? `#/results/${r.id}` : `#/print/${r.id}`)}
                >
                  <span>
                    {modeLabel(r)} · {r.delivery === "paper" ? "printed" : r.help}
                  </span>
                  <span className="muted">{when(r.startedAt)}</span>
                  <strong>{r.endedAt ? `${r.score} / ${r.maxScore}` : r.delivery === "paper" ? "answers to type in" : "not finished"}</strong>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
