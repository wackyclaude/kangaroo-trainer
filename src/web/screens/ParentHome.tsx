import { Face } from "../components/Face";
import { useEffect, useState, type FormEvent } from "react";
import { MAX_STUDENTS, type Contest, type Me, type OlympiadSettings, type Readiness, type Role } from "../../shared/types";
import { ContestToggles, OlympiadSettingsForm, type SavedOlympiad } from "../components/OlympiadSettings";
import { api, messageOf } from "../api";
import { AvatarPicker } from "../components/AvatarPicker";
import { go, modeLabel, when } from "../format";
import { Explorer } from "./Explorer";
import { BenchmarksPanel, ExportPanel, PrintPanel } from "./ParentPanels";
import { FeedbackInbox } from "../components/FeedbackInbox";
import { ContestSettings, ReadinessCard, countdownShort } from "../components/Readiness";

interface AdminProfile {
  id: number;
  nickname: string;
  avatar: string;
  photo: string | null;
  role: Role;
  grade: string | null;
  birthYear: number | null;
  locked: boolean;
  contests: Contest[];
  olympiad: OlympiadSettings;
  askAi: boolean;
  quest: boolean;
}

export function ParentHome({ me }: { me: Me }) {
  const [people, setPeople] = useState<AdminProfile[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const load = () => api.get<AdminProfile[]>("/api/admin/profiles").then(setPeople, (e) => setMsg({ ok: false, text: messageOf(e) }));
  useEffect(() => {
    void load();
  }, []);

  const students = people.filter((p) => p.role === "student");
  const [ready, setReady] = useState<Record<number, Readiness>>({});
  const [olyReady, setOlyReady] = useState<Record<number, Readiness>>({});
  const [brainReady, setBrainReady] = useState<Record<number, Readiness>>({});
  const loadBrain = (id: number) => api.get<Readiness>(`/api/readiness/${id}?contest=brain`).then((r) => setBrainReady((x) => ({ ...x, [id]: r })), () => undefined);
  const studentKey = students.map((s) => `${s.id}:${s.contests.join("+")}`).join(",");
  useEffect(() => {
    for (const s of students) {
      api.get<Readiness>(`/api/readiness/${s.id}`).then((r) => setReady((x) => ({ ...x, [s.id]: r })), () => undefined);
      if (s.contests.includes("brain")) void loadBrain(s.id);
      if (s.contests.includes("olympiad")) api.get<Readiness>(`/api/readiness/${s.id}?contest=olympiad`).then((r) => setOlyReady((x) => ({ ...x, [s.id]: r })), () => undefined);
    }
  }, [studentKey]);
  const savedOly = (id: number, saved: SavedOlympiad) => {
    setPeople((list) => list.map((p) => (p.id === id ? { ...p, contests: saved.contests, olympiad: saved.olympiad } : p)));
    if (saved.readiness) setOlyReady((x) => ({ ...x, [id]: saved.readiness! }));
    if (saved.contests.includes("brain")) void loadBrain(id);
  };

  const resetPin = async (p: AdminProfile) => {
    const rule = p.role === "parent" ? "6 to 12 digits" : "4 digits";
    const pin = window.prompt(`New PIN for ${p.nickname} (${rule}):`);
    if (!pin) return;
    try {
      await api.post(`/api/profiles/${p.id}/pin`, { pin });
      setMsg({ ok: true, text: `New PIN saved for ${p.nickname}.` });
      void load();
    } catch (e) {
      setMsg({ ok: false, text: messageOf(e) });
    }
  };

  const toggleQuest = async (p: AdminProfile) => {
    try {
      await api.patch(`/api/profiles/${p.id}`, { quest: !p.quest });
      setMsg({ ok: true, text: p.quest ? `${p.nickname} is back on the usual home screen.` : `${p.nickname} now gets the new Today screen: one daily mission for wizBRAIN.` });
      void load();
    } catch (e) {
      setMsg({ ok: false, text: messageOf(e) });
    }
  };

  const toggleAskAi = async (p: AdminProfile) => {
    try {
      await api.patch(`/api/profiles/${p.id}`, { askAi: !p.askAi });
      setMsg({ ok: true, text: p.askAi ? `Ask AI is off for ${p.nickname}.` : `${p.nickname} now sees "Ask AI" links (Gemini; ChatGPT from age 13) under worked solutions and in Boosts.` });
      void load();
    } catch (e) {
      setMsg({ ok: false, text: messageOf(e) });
    }
  };

  const removePhoto = async (p: AdminProfile) => {
    if (!window.confirm(`Remove ${p.nickname}'s own picture? Their avatar comes back.`)) return;
    try {
      await api.del(`/api/profiles/${p.id}/photo`);
      setMsg({ ok: true, text: `Removed ${p.nickname}'s picture.` });
      void load();
    } catch (e) {
      setMsg({ ok: false, text: messageOf(e) });
    }
  };

  const remove = async (p: AdminProfile) => {
    if (!window.confirm(`Delete ${p.nickname} and all of ${p.nickname}'s practice history? This can't be undone.`)) return;
    try {
      await api.del(`/api/profiles/${p.id}`);
      setMsg({ ok: true, text: `${p.nickname} was deleted.` });
      void load();
    } catch (e) {
      setMsg({ ok: false, text: messageOf(e) });
    }
  };

  return (
    <div className="stack" style={{ gap: 40 }}>
      <div>
        <h1>Admin corner</h1>
        <p className="muted">Hi {me.nickname}. See how everyone is doing, print papers, and manage students.</p>
      </div>

      <FeedbackInbox />

      <section className="panel stack">
        <h2>
          Students ({students.length} of {MAX_STUDENTS})
        </h2>
        {msg && (
          <div className={`message${msg.ok ? " ok" : ""}`} role="status">
            {msg.text}
          </div>
        )}
        <table className="people">
          <thead>
            <tr>
              <th scope="col">Profile</th>
              <th scope="col">Grade</th>
              <th scope="col">Born</th>
              <th scope="col">
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {people.map((p) => (
              <tr key={p.id}>
                <td>
                  <Face avatar={p.avatar} photo={p.photo} className="inline-face" /> <strong>{p.nickname}</strong>
                  {p.role === "parent" && <span className="muted"> (admin)</span>}
                  {p.locked && <span className="locked-note"> locked</span>}
                </td>
                <td>{p.grade ?? "—"}</td>
                <td>{p.birthYear ?? "—"}</td>
                <td>
                  <div className="row" style={{ justifyContent: "flex-end" }}>
                  <button type="button" className="btn quiet" onClick={() => resetPin(p)}>
                    {p.locked ? "Unlock and set PIN" : "Set new PIN"}
                  </button>
                  {p.photo && (
                    <button type="button" className="btn quiet" onClick={() => void removePhoto(p)}>
                      Remove picture
                    </button>
                  )}
                  {p.role === "student" && (
                    <button type="button" className="btn quiet" onClick={() => go(`#/insights/${p.id}`)}>
                      Progress
                    </button>
                  )}
                  {p.role === "student" && (
                    <button type="button" className="btn quiet" onClick={() => go(`#/history/${p.id}`)}>
                      History
                    </button>
                  )}
                  {p.role === "student" && p.contests.includes("brain") && (
                    <button type="button" className="btn quiet" onClick={() => go(`#/plan/${p.id}`)}>
                      Plan
                    </button>
                  )}
                  {p.role === "student" && p.contests.includes("brain") && (
                    <button type="button" className="btn quiet" aria-pressed={p.quest} onClick={() => void toggleQuest(p)} title="The new Today screen with one daily mission (wizBRAIN)">
                      New experience: {p.quest ? "on" : "off"}
                    </button>
                  )}
                  {p.role === "student" && (
                    <button type="button" className="btn quiet" aria-pressed={p.askAi} onClick={() => void toggleAskAi(p)} title="Links under worked solutions that open Gemini (and ChatGPT from age 13) with the question">
                      Ask AI: {p.askAi ? "on" : "off"}
                    </button>
                  )}
                  {p.role === "student" && (
                    <button type="button" className="btn quiet" onClick={() => remove(p)}>
                      Delete
                    </button>
                  )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {adding ? (
          <AddStudent
            onCancel={() => setAdding(false)}
            onAdded={(name) => {
              setAdding(false);
              setMsg({ ok: true, text: `${name} was added. Their sticker is on the start screen now.` });
              void load();
            }}
          />
        ) : (
          <div>
            <button type="button" className="btn primary" disabled={students.length >= MAX_STUDENTS} onClick={() => setAdding(true)}>
              Add a student
            </button>
          </div>
        )}
      </section>

      {students.length > 0 && (
        <section className="panel stack" aria-labelledby="contest-h">
          <div>
            <h2 id="contest-h">Contests, countdown and readiness</h2>
            <p className="muted">
              Turn the Olympiad on per student. Readiness blends skill (40%: each focus area towards 80% right; Olympiad: most level 1–3 questions right), score (40%: Kangaroo
              estimate against the target; Olympiad: recent full papers against each year's cutoff) and practice (20%: papers and different questions).
            </p>
          </div>
          <div className="ready-grid">
            {students.map((s) => {
              const r = ready[s.id];
              return (
                <div key={s.id} className="ready-student">
                  <h3>
                    {s.avatar} {s.nickname}
                  </h3>
                  <ContestToggles profileId={s.id} name={s.nickname} value={s.contests} onSaved={(saved) => savedOly(s.id, saved)} />
                  {(s.contests.includes("kangaroo") || s.contests.includes("brain")) &&
                    (r ? (
                      <>
                        {s.contests.includes("kangaroo") && <ReadinessCard r={r} headingLevel={3} title={`wizSMART: ${r.percent}% ready`} idKey={String(s.id)} />}
                        {s.contests.includes("brain") && brainReady[s.id] && (
                          <ReadinessCard r={brainReady[s.id]!} headingLevel={3} title={`wizBRAIN: ${brainReady[s.id]!.percent}% ready`} idKey={`${s.id}-brain`} />
                        )}
                        <p className="muted small-line">{countdownShort(r.contest)}</p>
                        <ContestSettings
                          profileId={s.id}
                          name={s.nickname}
                          r={r}
                          onSaved={(n) => {
                            setReady((x) => ({ ...x, [s.id]: n }));
                            if (s.contests.includes("brain")) void loadBrain(s.id);
                          }}
                        />
                      </>
                    ) : (
                      <p className="muted">Loading {s.nickname}…</p>
                    ))}
                  {s.contests.includes("olympiad") && olyReady[s.id] && (
                    <>
                      {olyReady[s.id]!.suggestWiden && (
                        <div className="message ok stack" role="status">
                          <span>
                            {s.nickname} got {olyReady[s.id]!.suggestWiden!.right} of the last {olyReady[s.id]!.suggestWiden!.of} level-{olyReady[s.id]!.suggestWiden!.to - 1} Olympiad questions
                            right. Ready for level {olyReady[s.id]!.suggestWiden!.to}?
                          </span>
                          <div>
                            <button
                              type="button"
                              className="btn primary small"
                              onClick={() =>
                                api
                                  .put<SavedOlympiad>(`/api/profiles/${s.id}/olympiad`, { maxLevel: olyReady[s.id]!.suggestWiden!.to })
                                  .then((saved) => savedOly(s.id, saved), (e) => setMsg({ ok: false, text: messageOf(e) }))
                              }
                            >
                              Add level {olyReady[s.id]!.suggestWiden!.to}
                            </button>
                          </div>
                        </div>
                      )}
                      <ReadinessCard r={olyReady[s.id]!} headingLevel={3} title={`Olympiad: ${olyReady[s.id]!.percent}% ready`} idKey={`${s.id}-oly`} />
                      <p className="muted small-line">{countdownShort(olyReady[s.id]!.contest, "olympiad")}</p>
                      <OlympiadSettingsForm key={JSON.stringify(s.olympiad)} profileId={s.id} name={s.nickname} value={s.olympiad} r={olyReady[s.id]!} onSaved={(saved) => savedOly(s.id, saved)} />
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <BenchmarksPanel />
      <PrintPanel students={students} />
      <ExportPanel />
      <Explorer />
    </div>
  );
}

function AddStudent({ onAdded, onCancel }: { onAdded: (name: string) => void; onCancel: () => void }) {
  const [nickname, setNickname] = useState("");
  const [avatar, setAvatar] = useState("🦘");
  const [grade, setGrade] = useState("");
  const [birthYear, setBirthYear] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pin)) return setError("A student PIN is exactly 4 digits.");
    try {
      await api.post("/api/profiles", {
        nickname,
        avatar,
        grade: grade || null,
        birthYear: birthYear ? Number(birthYear) : null,
        pin,
      });
      onAdded(nickname);
    } catch (err) {
      setError(messageOf(err));
    }
  };

  return (
    <form className="stack" onSubmit={submit}>
      <h3>New student</h3>
      <label className="field">
        Nickname <span className="hint">No full names needed</span>
        <input value={nickname} maxLength={20} onChange={(e) => setNickname(e.target.value)} required />
      </label>
      <div className="field">
        <strong>Avatar</strong>
        <AvatarPicker value={avatar} onChange={setAvatar} />
      </div>
      <div className="row">
        <label className="field">
          Grade
          <input value={grade} maxLength={20} placeholder="e.g. Grade 6" onChange={(e) => setGrade(e.target.value)} />
        </label>
        <label className="field">
          Birth year
          <input inputMode="numeric" value={birthYear} placeholder="e.g. 2015" onChange={(e) => setBirthYear(e.target.value.replace(/\D/g, "").slice(0, 4))} />
        </label>
      </div>
      <label className="field">
        4-digit PIN
        <input type="password" inputMode="numeric" autoComplete="new-password" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))} required />
      </label>
      {error && <div className="message" role="alert">{error}</div>}
      <div className="row">
        <button className="btn primary">Add student</button>
        <button type="button" className="btn quiet" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
