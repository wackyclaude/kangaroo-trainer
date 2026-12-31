// The interactive part of each Boost. Small, self-contained, no contest content.
import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { WidgetId } from "../../shared/boosts";

export function Widget({ id }: { id: WidgetId }) {
  switch (id) {
    case "cube":
      return <CubeWidget />;
    case "routes":
      return <RoutesWidget />;
    case "mirror":
      return <MirrorWidget />;
    case "area":
      return <AreaWidget />;
    case "fraction":
      return <FractionWidget />;
    case "lastDigit":
      return <LastDigitWidget />;
    case "net":
      return <NetWidget />;
    case "angles":
      return <AnglesWidget />;
    default:
      return <p className="muted">This one has no interactive part yet.</p>;
  }
}

const COLOURS = { 3: "#e5484d", 2: "#f08c00", 1: "#3d7bff", 0: "#1f9d55" } as const;
type Painted = keyof typeof COLOURS;

// ---- Cubes: a painted n×n×n cube ----
function CubeWidget() {
  const [n, setN] = useState(3);
  const [show, setShow] = useState<Painted>(3);
  const s = 150 / n;
  const c = 0.866;
  const P = (x: number, y: number, z: number) => `${160 + (x - y) * c * s},${30 + (x + y) * 0.5 * s + (n - z) * s}`;
  const kind = (i: number, j: number): Painted => {
    const e = (v: number) => (v === 0 || v === n - 1 ? 1 : 0);
    return (e(i) + e(j) + 1) as Painted;
  };
  const cells: { pts: string; k: Painted; shade: number }[] = [];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      // Top face (z = n), right face (x = n), left face (y = n).
      cells.push({ pts: [P(i, j, n), P(i + 1, j, n), P(i + 1, j + 1, n), P(i, j + 1, n)].join(" "), k: kind(i, j), shade: 1 });
      cells.push({ pts: [P(n, i, j), P(n, i + 1, j), P(n, i + 1, j + 1), P(n, i, j + 1)].join(" "), k: kind(i, j), shade: 0.8 });
      cells.push({ pts: [P(i, n, j), P(i + 1, n, j), P(i + 1, n, j + 1), P(i, n, j + 1)].join(" "), k: kind(i, j), shade: 0.65 });
    }
  const m = Math.max(0, n - 2);
  const totals: Record<Painted, number> = { 3: 8, 2: 12 * m, 1: 6 * m * m, 0: m * m * m };
  const rule: Record<Painted, string> = { 3: "8 corners", 2: `12 edges × ${m}`, 1: `6 faces × ${m}×${m}`, 0: `${m}×${m}×${m} inside` };
  return (
    <div className="widget stack">
      <div className="row">
        <label>
          Size {n}×{n}×{n}{" "}
          <input type="range" min={2} max={5} value={n} onChange={(e) => setN(Number(e.target.value))} aria-label="Cube size" />
        </label>
      </div>
      <div className="row" role="group" aria-label="Which small cubes">
        {([3, 2, 1, 0] as Painted[]).map((k) => (
          <button key={k} type="button" className={`btn small${show === k ? " primary" : ""}`} onClick={() => setShow(k)}>
            {k} painted face{k === 1 ? "" : "s"}
          </button>
        ))}
      </div>
      <svg viewBox="0 0 320 330" className="widget-svg" role="img" aria-label={`A ${n} by ${n} by ${n} cube`}>
        {cells.map((cl, i) => (
          <polygon key={i} points={cl.pts} fill={cl.k === show ? COLOURS[show] : "#fff"} fillOpacity={cl.k === show ? cl.shade : 1} stroke="#1f2a56" strokeWidth={1.2} />
        ))}
      </svg>
      <p>
        <strong>
          {totals[show]} small cube{totals[show] === 1 ? "" : "s"}
        </strong>{" "}
        with {show} painted face{show === 1 ? "" : "s"}: {rule[show]}.{show === 0 && " You can't see them: they're hidden inside."}
      </p>
      <p className="muted small-line">
        Check: {totals[3]} + {totals[2]} + {totals[1]} + {totals[0]} = {n * n * n} = {n}×{n}×{n} ✓
      </p>
    </div>
  );
}

// ---- Counting: routes on a grid ----
function choose(a: number, b: number): number {
  let r = 1;
  for (let i = 1; i <= b; i++) r = (r * (a - b + i)) / i;
  return Math.round(r);
}
function RoutesWidget() {
  const [size, setSize] = useState(3);
  const [shown, setShown] = useState<Set<string>>(new Set(["0,0"]));
  const [hint, setHint] = useState("");
  const step = 260 / size;
  const pos = (i: number, j: number) => ({ x: 30 + i * step, y: 290 - j * step });
  const open = (i: number, j: number) => {
    const key = `${i},${j}`;
    const ok = (i === 0 || shown.has(`${i - 1},${j}`)) && (j === 0 || shown.has(`${i},${j - 1}`));
    if (!ok) return setHint("First fill the corner to the left and the one below it.");
    setHint(i > 0 && j > 0 ? `${choose(i - 1 + j, j)} from the left + ${choose(i + j - 1, i)} from below = ${choose(i + j, i)}` : "Along the edge there's only 1 way.");
    setShown(new Set([...shown, key]));
  };
  const done = shown.has(`${size},${size}`);
  return (
    <div className="widget stack">
      <div className="row">
        <label>
          Grid {size}×{size}{" "}
          <input
            type="range"
            min={2}
            max={4}
            value={size}
            aria-label="Grid size"
            onChange={(e) => {
              setSize(Number(e.target.value));
              setShown(new Set(["0,0"]));
              setHint("");
            }}
          />
        </label>
        <button type="button" className="btn small" onClick={() => setShown(new Set(["0,0"]))}>
          Start again
        </button>
      </div>
      <svg viewBox="0 0 320 320" className="widget-svg" role="img" aria-label="Street grid">
        {Array.from({ length: size + 1 }, (_, k) => (
          <g key={k}>
            <line x1={pos(0, k).x} y1={pos(0, k).y} x2={pos(size, k).x} y2={pos(size, k).y} stroke="#9aa5c4" strokeWidth={3} />
            <line x1={pos(k, 0).x} y1={pos(k, 0).y} x2={pos(k, size).x} y2={pos(k, size).y} stroke="#9aa5c4" strokeWidth={3} />
          </g>
        ))}
        {Array.from({ length: (size + 1) * (size + 1) }, (_, k) => {
          const i = k % (size + 1);
          const j = Math.floor(k / (size + 1));
          const p = pos(i, j);
          const on = shown.has(`${i},${j}`);
          const goal = i === size && j === size;
          return (
            <g key={k} onClick={() => open(i, j)} style={{ cursor: "pointer" }} role="button" aria-label={on ? `${choose(i + j, i)} routes` : "Reveal"}>
              <circle cx={p.x} cy={p.y} r={16} fill={on ? (goal ? "#1f9d55" : "#ffc23d") : "#fff"} stroke={goal ? "#1f9d55" : "#1f2a56"} strokeWidth={2} />
              <text x={p.x} y={p.y + 5} textAnchor="middle" fontSize={14} fontWeight={700} fill={on && goal ? "#fff" : "#1f2a56"}>
                {on ? choose(i + j, i) : "?"}
              </text>
            </g>
          );
        })}
      </svg>
      <p role="status">{done ? `🎉 ${choose(2 * size, size)} routes to the top-right corner. Imagine drawing them all one by one!` : hint || "Start next to the bottom-left corner, and work your way to the top-right (green)."}</p>
    </div>
  );
}

// ---- Views: flips and turns ----
type Cells = [number, number][];
const SHAPE: Cells = [
  [0, 0],
  [1, 0],
  [2, 0],
  [0, 1],
  [0, 2],
  [1, 2],
  [0, 3],
];
const N = 4;
const norm = (c: Cells) => c.map(([x, y]) => `${x},${y}`).sort().join(" ");
const flipLR = (c: Cells): Cells => c.map(([x, y]) => [N - 1 - x, y]);
const flipUD = (c: Cells): Cells => c.map(([x, y]) => [x, N - 1 - y]);
const turn = (c: Cells): Cells => c.map(([x, y]) => [N - 1 - y, x]);
function MirrorWidget() {
  const targets = useMemo(() => [flipLR(SHAPE), turn(turn(SHAPE)), turn(SHAPE), flipUD(turn(SHAPE)), turn(flipLR(SHAPE))], []);
  const [t, setT] = useState(0);
  const [mine, setMine] = useState<Cells>(SHAPE);
  const [moves, setMoves] = useState(0);
  const match = norm(mine) === norm(targets[t]!);
  const act = (f: (c: Cells) => Cells) => {
    setMine(f(mine));
    setMoves(moves + 1);
  };
  const Grid = ({ cells, label }: { cells: Cells; label: string }) => (
    <figure className="mirror-fig">
      <svg viewBox="0 0 120 120" className="widget-svg small" role="img" aria-label={label}>
        {Array.from({ length: N * N }, (_, k) => (
          <rect key={k} x={10 + (k % N) * 25} y={10 + Math.floor(k / N) * 25} width={25} height={25} fill="#fff" stroke="#c9d0e4" />
        ))}
        {cells.map(([x, y]) => (
          <rect key={`${x},${y}`} x={10 + x * 25} y={10 + y * 25} width={25} height={25} fill="#3d7bff" stroke="#1f2a56" />
        ))}
        {/* A dot marks one corner, so you can follow it. */}
        <circle cx={10 + cells[0]![0] * 25 + 12.5} cy={10 + cells[0]![1] * 25 + 12.5} r={6} fill="#ffc23d" stroke="#1f2a56" />
      </svg>
      <figcaption>{label}</figcaption>
    </figure>
  );
  return (
    <div className="widget stack">
      <div className="row mirror-row">
        <Grid cells={mine} label="Yours" />
        <Grid cells={targets[t]!} label="Target" />
      </div>
      <div className="row" role="group" aria-label="Moves">
        <button type="button" className="btn small" onClick={() => act(flipLR)}>
          ↔ Mirror left–right
        </button>
        <button type="button" className="btn small" onClick={() => act(flipUD)}>
          ↕ Mirror up–down
        </button>
        <button type="button" className="btn small" onClick={() => act(turn)}>
          ↻ Quarter turn
        </button>
      </div>
      <p role="status">{match ? `✓ Matched in ${moves} move${moves === 1 ? "" : "s"}!` : `Moves: ${moves}. Follow the yellow dot.`}</p>
      {match && (
        <button
          type="button"
          className="btn small"
          onClick={() => {
            setT((t + 1) % targets.length);
            setMine(SHAPE);
            setMoves(0);
          }}
        >
          Next target
        </button>
      )}
    </div>
  );
}

// ---- Areas: the sliding triangle ----
function AreaWidget() {
  const [apex, setApex] = useState(2);
  const u = 25;
  const X = (v: number) => 20 + v * u;
  const Y = (v: number) => 140 - v * u;
  return (
    <div className="widget stack">
      <svg viewBox="0 0 340 160" className="widget-svg" role="img" aria-label="A triangle with base 6 and height 4">
        {Array.from({ length: 13 }, (_, i) => (
          <line key={`v${i}`} x1={X(i)} y1={Y(0)} x2={X(i)} y2={Y(5)} stroke="#e3e7f3" />
        ))}
        {Array.from({ length: 6 }, (_, i) => (
          <line key={`h${i}`} x1={X(0)} y1={Y(i)} x2={X(12)} y2={Y(i)} stroke="#e3e7f3" />
        ))}
        <line x1={X(0)} y1={Y(4)} x2={X(12)} y2={Y(4)} stroke="#9aa5c4" strokeDasharray="4 4" />
        <polygon points={`${X(0)},${Y(0)} ${X(6)},${Y(0)} ${X(apex)},${Y(4)}`} fill="#3d7bff" fillOpacity={0.35} stroke="#1f2a56" strokeWidth={2} />
        <line x1={X(apex)} y1={Y(4)} x2={X(apex)} y2={Y(0)} stroke="#e5484d" strokeDasharray="3 3" strokeWidth={2} />
        {apex > 6 && <line x1={X(6)} y1={Y(0)} x2={X(apex)} y2={Y(0)} stroke="#e5484d" strokeDasharray="3 3" strokeWidth={2} />}
        <circle cx={X(apex)} cy={Y(4)} r={7} fill="#ffc23d" stroke="#1f2a56" />
      </svg>
      <label>
        Move the top point{" "}
        <input type="range" min={0} max={12} step={0.5} value={apex} onChange={(e) => setApex(Number(e.target.value))} aria-label="Top point" />
      </label>
      <p role="status">
        Base 6, height 4 (the red line, straight down to the base line): area = ½ × 6 × 4 = <strong>12</strong>. {apex !== 2 ? "Still 12!" : ""}
      </p>
      <p className="muted small-line">The height is measured straight up from the base line, even when the top point is outside the base.</p>
    </div>
  );
}

// ---- Fractions: bar and stacked discounts ----
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
function FractionWidget() {
  const [parts, setParts] = useState(8);
  const [on, setOn] = useState<Set<number>>(new Set([0, 1, 2]));
  const [d1, setD1] = useState(25);
  const [d2, setD2] = useState(10);
  const k = [...on].filter((i) => i < parts).length;
  const g = gcd(k, parts) || 1;
  const after = 40 * (1 - d1 / 100) * (1 - d2 / 100);
  return (
    <div className="widget stack">
      <label>
        Split into {parts} parts{" "}
        <input
          type="range"
          min={2}
          max={12}
          value={parts}
          aria-label="Number of parts"
          onChange={(e) => {
            setParts(Number(e.target.value));
            setOn(new Set());
          }}
        />
      </label>
      <div className="fraction-bar" role="group" aria-label="Click parts to shade them">
        {Array.from({ length: parts }, (_, i) => (
          <button
            key={i}
            type="button"
            className={on.has(i) ? "on" : ""}
            aria-pressed={on.has(i)}
            aria-label={`Part ${i + 1}`}
            onClick={() => {
              const next = new Set(on);
              if (next.has(i)) next.delete(i);
              else next.add(i);
              setOn(next);
            }}
          />
        ))}
      </div>
      <p role="status">
        <strong>
          {k}/{parts}
        </strong>
        {g > 1 && k > 0 ? ` = ${k / g}/${parts / g}` : ""} = {Math.round((k / parts) * 1000) / 10}% = {(k / parts).toFixed(3).replace(/0+$/, "").replace(/\.$/, "")}
      </p>
      <h4>Discount after discount (price €40)</h4>
      <div className="row">
        <label>
          First {d1}% off <input type="range" min={0} max={50} step={5} value={d1} onChange={(e) => setD1(Number(e.target.value))} aria-label="First discount" />
        </label>
        <label>
          Then {d2}% off <input type="range" min={0} max={50} step={5} value={d2} onChange={(e) => setD2(Number(e.target.value))} aria-label="Second discount" />
        </label>
      </div>
      <p>
        €40 → €{(40 * (1 - d1 / 100)).toFixed(2)} → <strong>€{after.toFixed(2)}</strong>. Total discount {Math.round((1 - after / 40) * 1000) / 10}%, not {d1 + d2}%.
      </p>
    </div>
  );
}

// ---- Digits: last digits of powers ----
function LastDigitWidget() {
  const [base, setBase] = useState(7);
  const [count, setCount] = useState(1);
  const digits = useMemo(() => {
    const out: number[] = [];
    let d = base % 10;
    for (let i = 0; i < count; i++) {
      out.push(d);
      d = (d * base) % 10;
    }
    return out;
  }, [base, count]);
  const cycle = useMemo(() => {
    const seen: number[] = [];
    let d = base % 10;
    while (!seen.includes(d)) {
      seen.push(d);
      d = (d * base) % 10;
    }
    return seen;
  }, [base]);
  return (
    <div className="widget stack">
      <div className="row" role="group" aria-label="Pick a number">
        {[2, 3, 4, 7, 8, 9].map((b) => (
          <button
            key={b}
            type="button"
            className={`btn small${base === b ? " primary" : ""}`}
            onClick={() => {
              setBase(b);
              setCount(1);
            }}
          >
            {b}
          </button>
        ))}
      </div>
      <ol className="digit-list">
        {digits.map((d, i) => (
          <li key={i} className={i >= cycle.length ? "repeat" : ""}>
            <span className="muted">
              {base}
              <sup>{i + 1}</sup>
            </span>{" "}
            ends in <strong>{d}</strong>
          </li>
        ))}
      </ol>
      <button type="button" className="btn small" onClick={() => setCount(Math.min(12, count + 1))} disabled={count >= 12}>
        × {base} again
      </button>
      {count > cycle.length && (
        <p role="status">
          🔁 The last digits repeat every <strong>{cycle.length}</strong>: {cycle.join(", ")}. So {base}
          <sup>100</sup> ends in {cycle[(100 - 1) % cycle.length]}.
        </p>
      )}
    </div>
  );
}

// ---- Folding: build a net and fold it ----
type Pos = { down: number; up: number; n: number; s: number; e: number; w: number };
const MOVES: [number, number, (p: Pos) => Pos][] = [
  [1, 0, (p) => ({ ...p, down: p.e, e: p.up, up: p.w, w: p.down })],
  [-1, 0, (p) => ({ ...p, down: p.w, w: p.up, up: p.e, e: p.down })],
  [0, -1, (p) => ({ ...p, down: p.n, n: p.up, up: p.s, s: p.down })],
  [0, 1, (p) => ({ ...p, down: p.s, s: p.up, up: p.n, n: p.down })],
];
/** Rolls a cube over the squares: each square gets the cube face that lands on it. Null = not a cube net. */
export function foldNet(cells: string[]): Map<string, number> | null {
  if (cells.length !== 6) return null;
  const set = new Set(cells);
  const face = new Map<string, number>();
  const start = cells[0]!;
  const queue: [string, Pos][] = [[start, { down: 0, up: 1, n: 2, s: 3, e: 4, w: 5 }]];
  face.set(start, 0);
  while (queue.length) {
    const [key, p] = queue.shift()!;
    const [x, y] = key.split(",").map(Number) as [number, number];
    for (const [dx, dy, roll] of MOVES) {
      const k = `${x + dx},${y + dy}`;
      if (!set.has(k) || face.has(k)) continue;
      const q = roll(p);
      face.set(k, q.down);
      queue.push([k, q]);
    }
  }
  if (face.size !== 6) return null;
  return new Set(face.values()).size === 6 ? face : null;
}
const PAIR_COLOURS = ["#3d7bff", "#f08c00", "#1f9d55"];
function NetWidget() {
  const [cells, setCells] = useState<string[]>(["2,1", "1,2", "2,2", "3,2", "2,3", "2,4"]);
  const folded = foldNet(cells);
  const toggle = (k: string) => setCells(cells.includes(k) ? cells.filter((c) => c !== k) : [...cells, k]);
  return (
    <div className="widget stack">
      <svg viewBox="0 0 260 260" className="widget-svg" role="img" aria-label="Net builder">
        {Array.from({ length: 25 }, (_, i) => {
          const x = i % 5;
          const y = Math.floor(i / 5);
          const k = `${x},${y}`;
          const on = cells.includes(k);
          const f = folded?.get(k);
          return (
            <g key={k} onClick={() => toggle(k)} style={{ cursor: "pointer" }} role="button" aria-pressed={on} aria-label={`Square ${x + 1},${y + 1}`}>
              <rect x={5 + x * 50} y={5 + y * 50} width={50} height={50} fill={on ? (f !== undefined ? PAIR_COLOURS[Math.floor(f / 2)] : "#9aa5c4") : "#fff"} fillOpacity={on ? 0.85 : 1} stroke={on ? "#1f2a56" : "#d5dbea"} strokeWidth={on ? 2 : 1} />
              {f !== undefined && (
                <text x={30 + x * 50} y={36 + y * 50} textAnchor="middle" fontWeight={700} fontSize={18} fill="#fff">
                  {"AABBCC"[f]}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <p role="status">
        {cells.length !== 6
          ? `${cells.length} squares: a cube needs exactly 6.`
          : folded
            ? "✓ This folds into a cube! Squares with the same colour and letter end up opposite each other."
            : "✗ This doesn't fold into a cube: two squares would land on the same face."}
      </p>
      <p className="muted small-line">Try: a straight row of 4 with one square above and one below. Then try a 2×3 block.</p>
    </div>
  );
}

// ---- Angles: a triangle you can drag ----
type Pt = { x: number; y: number };
function angleAt(a: Pt, b: Pt, c: Pt): number {
  const v1 = { x: b.x - a.x, y: b.y - a.y };
  const v2 = { x: c.x - a.x, y: c.y - a.y };
  const cos = (v1.x * v2.x + v1.y * v2.y) / (Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y) || 1);
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
}
/** Whole degrees that still add up to exactly 180 (largest remainder). */
export function roundTo180(xs: number[]): number[] {
  const floors = xs.map(Math.floor);
  let left = 180 - floors.reduce((s, v) => s + v, 0);
  const order = xs.map((v, i) => [v - Math.floor(v), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) if (left-- > 0) floors[i]! += 1;
  return floors;
}
function AnglesWidget() {
  const [pts, setPts] = useState<Pt[]>([
    { x: 40, y: 220 },
    { x: 280, y: 220 },
    { x: 120, y: 50 },
  ]);
  const drag = useRef<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const move = (e: ReactPointerEvent) => {
    if (drag.current === null || !svg.current) return;
    const r = svg.current.getBoundingClientRect();
    const x = Math.max(10, Math.min(310, ((e.clientX - r.left) / r.width) * 320));
    const y = Math.max(10, Math.min(250, ((e.clientY - r.top) / r.height) * 260));
    setPts(pts.map((p, i) => (i === drag.current ? { x, y } : p)));
  };
  const raw = [angleAt(pts[0]!, pts[1]!, pts[2]!), angleAt(pts[1]!, pts[2]!, pts[0]!), angleAt(pts[2]!, pts[0]!, pts[1]!)];
  const deg = roundTo180(raw);
  const names = ["A", "B", "C"];
  const centre = { x: (pts[0]!.x + pts[1]!.x + pts[2]!.x) / 3, y: (pts[0]!.y + pts[1]!.y + pts[2]!.y) / 3 };
  return (
    <div className="widget stack">
      <svg ref={svg} viewBox="0 0 320 260" className="widget-svg touch-none" onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerLeave={() => (drag.current = null)} role="img" aria-label="A triangle with draggable corners">
        <polygon points={pts.map((p) => `${p.x},${p.y}`).join(" ")} fill="#3d7bff" fillOpacity={0.2} stroke="#1f2a56" strokeWidth={2} />
        {pts.map((p, i) => {
          const lx = p.x + (centre.x - p.x) * 0.28;
          const ly = p.y + (centre.y - p.y) * 0.28;
          return (
            <g key={i}>
              <text x={lx} y={ly + 5} textAnchor="middle" fontSize={14} fontWeight={700} fill="#1f2a56">
                {deg[i]}°
              </text>
              <circle
                cx={p.x}
                cy={p.y}
                r={11}
                fill={["#e5484d", "#f08c00", "#1f9d55"][i]}
                stroke="#1f2a56"
                style={{ cursor: "grab" }}
                onPointerDown={(e) => {
                  drag.current = i;
                  (e.target as Element).setPointerCapture?.(e.pointerId);
                }}
              />
              <text x={p.x} y={p.y + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill="#fff" pointerEvents="none">
                {names[i]}
              </text>
            </g>
          );
        })}
      </svg>
      <p role="status">
        {deg[0]}° + {deg[1]}° + {deg[2]}° = <strong>180°</strong>. Drag a corner: the angles change, the total never does.
      </p>
    </div>
  );
}
