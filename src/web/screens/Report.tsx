import { useEffect, useState } from "react";
import type { QuestView } from "../../shared/quest";
import { api } from "../api";
import { go } from "../format";
import { Plan } from "./Plan";

/** "My report": Boosts, then the theme map and progress from the plan. */
export function Report() {
  const [v, setV] = useState<QuestView | null>(null);
  useEffect(() => {
    api.get<QuestView>("/api/quest").then(setV, () => undefined);
  }, []);
  return (
    <Plan report>
      {v && (
        <section className="panel stack" aria-labelledby="boosts">
          <h2 id="boosts">Boosts</h2>
          <p className="muted small-line">Short interactive lessons, about 8 minutes each. 🏅 = done. ⭐ = the plan suggests it now.</p>
          <ul className="boost-cards">
            {v.boosts.map((b) => (
              <li key={b.theme}>
                <button type="button" className={`boost-card${b.best ? " done" : ""}`} onClick={() => go(`#/boost/${b.theme}`)}>
                  <strong>
                    {b.best ? "🏅 " : b.suggested ? "⭐ " : ""}
                    {b.title}
                  </strong>
                  <span>{b.name}</span>
                  <span className="muted small-line">
                    ~{b.perPaper} per paper{b.mistakes ? ` · ${b.mistakes} of your mistakes` : ""}
                    {b.best ? ` · best ${b.best}` : ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Plan>
  );
}
