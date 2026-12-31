import { Mascot } from "./Mascot";
import { buddyOf, type Me } from "../../shared/types";
import { Face } from "./Face";
import { useSkin } from "../skin";

const TABS = [
  { hash: "#/", label: "Home", d: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" },
  { hash: "#/plan", label: "My plan", d: "M4 5h16v15H4zM4 10h16M8 3v4M16 3v4M8 14l2 2 4-4", brain: true },
  { hash: "#/progress", label: "Progress", d: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
  { hash: "#/badges", label: "Badges", d: "M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM8.500 14L7 22l5-3 5 3-1.500-8" },
  { hash: "#/me", label: "Me", d: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" },
];

/** The new "Today" experience: one mission on Today, everything else in the other tabs. */
const QUEST_TABS = [
  { hash: "#/", label: "Today", d: "M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6-4.5-4.2 6.1-.7z" },
  { hash: "#/practice", label: "Practice", d: "M4 6h16M4 12h16M4 18h10" },
  { hash: "#/fix", label: "Mistakes", d: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9 9l6 6M15 9l-6 6" },
  { hash: "#/report", label: "Report", d: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
  { hash: "#/me", label: "Me", d: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" },
];

/** Students get four places to go (a bar at the bottom on phones); the parent keeps "Switch profile". */
export function TopBar({ me, hash = "#/", onSignOut }: { me?: Me | null; hash?: string; onSignOut?: () => void }) {
  const skin = useSkin();
  const buddy = me?.buddy ?? buddyOf(null, skin);
  const student = me?.role === "student";
  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-badge" aria-hidden="true">
          {buddy === "none" ? <span className="brand-mark">KT</span> : <Mascot buddy={buddy} mood="calm" headOnly size={26} />}
        </span>
        Kangaroo Trainer
      </div>
      {student && (
        <nav className="main-nav" aria-label="Main">
          {(me?.quest ? QUEST_TABS : TABS.filter((t) => !("brain" in t) || me?.contests.includes("brain"))).map((t) => (
            <a key={t.hash} href={t.hash} aria-current={hash === t.hash ? "page" : undefined}>
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d={t.d} />
              </svg>
              {t.label}
            </a>
          ))}
        </nav>
      )}
      {me && !student && (
        <div className="row">
          <Face avatar={me.avatar} photo={me.photo} className="bar-face" />
          <strong>{me.nickname}</strong>
          <button type="button" className="btn quiet" onClick={onSignOut}>
            Switch profile
          </button>
        </div>
      )}
    </header>
  );
}
