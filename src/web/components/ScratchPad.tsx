import { useEffect, useRef } from "react";

export const PEN_COLOURS = [
  { id: "blue", label: "Blue", value: "#3d7bff" },
  { id: "red", label: "Red", value: "#e5484d" },
  { id: "green", label: "Green", value: "#1f9d55" },
  { id: "orange", label: "Orange", value: "#f08c00" },
  { id: "ink", label: "Dark blue", value: "#1f2a56" },
  { id: "eraser", label: "Eraser", value: "eraser" },
] as const;
export type PenId = (typeof PEN_COLOURS)[number]["id"];

interface Stroke {
  pen: PenId;
  /** Points as fractions of the pad's width and height, so the drawing stays on the picture when the layout changes. */
  pts: [number, number][];
}

/**
 * A see-through drawing layer over the question, for working things out. Not saved.
 * Each stroke is kept in picture coordinates and redrawn whenever the pad changes size (a picture
 * loading, the window resizing, the layout switching), so the pen always lands under the finger.
 */
export function ScratchPad({ clearKey, onDraw, pen = "blue" }: { clearKey: number; onDraw?: () => void; pen?: PenId }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drew = useRef(onDraw);
  drew.current = onDraw;
  const penRef = useRef<PenId>(pen);
  penRef.current = pen;

  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const strokes: Stroke[] = [];
    let current: Stroke | null = null;
    let w = 0;
    let h = 0;

    const paint = (s: Stroke, from = 0) => {
      const p = s.pts;
      if (!p.length) return;
      const erase = s.pen === "eraser";
      ctx.globalCompositeOperation = erase ? "destination-out" : "source-over";
      ctx.lineWidth = erase ? 22 : 3;
      ctx.strokeStyle = erase ? "#000" : (PEN_COLOURS.find((x) => x.id === s.pen)?.value ?? "#3d7bff");
      ctx.beginPath();
      const start = Math.max(0, from - 1);
      ctx.moveTo(p[start]![0] * w, p[start]![1] * h);
      for (let i = start + 1; i < p.length; i++) ctx.lineTo(p[i]![0] * w, p[i]![1] * h);
      if (p.length === 1) ctx.lineTo(p[0]![0] * w + 0.1, p[0]![1] * h);
      ctx.stroke();
    };

    // Match the bitmap to the pad's real size on screen, then redraw everything.
    const fit = () => {
      const r = c.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const dpr = window.devicePixelRatio || 1;
      w = r.width;
      h = r.height;
      c.width = Math.round(r.width * dpr);
      c.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (const s of strokes) paint(s);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(c);

    // Measure on every event: the page may have scrolled or moved since the last one.
    const at = (e: PointerEvent): [number, number] => {
      const r = c.getBoundingClientRect();
      if (Math.abs(r.width - w) > 0.5 || Math.abs(r.height - h) > 0.5) fit();
      return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
    };
    const down = (e: PointerEvent) => {
      drew.current?.();
      c.setPointerCapture(e.pointerId);
      current = { pen: penRef.current, pts: [at(e)] };
      strokes.push(current);
      paint(current);
    };
    const move = (e: PointerEvent) => {
      if (!current) return;
      // Use every point the device reported (pens report many between frames).
      const events = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [e];
      const from = current.pts.length;
      for (const ev of events.length ? events : [e]) current.pts.push(at(ev));
      paint(current, from);
    };
    const up = () => (current = null);
    c.addEventListener("pointerdown", down);
    c.addEventListener("pointermove", move);
    c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", up);
    return () => {
      ro.disconnect();
      c.removeEventListener("pointerdown", down);
      c.removeEventListener("pointermove", move);
      c.removeEventListener("pointerup", up);
      c.removeEventListener("pointercancel", up);
    };
  }, [clearKey]);

  return (
    <canvas
      ref={ref}
      key={clearKey}
      className={`scratch${pen === "eraser" ? " erasing" : ""}`}
      aria-label="Scratch pad: draw with your finger or pencil"
    />
  );
}
