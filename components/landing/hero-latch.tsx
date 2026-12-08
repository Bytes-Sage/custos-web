"use client";
import { useEffect, useState } from "react";
import { Latch } from "@/components/latch";
import { useHold } from "@/components/vault/freeze";
import type { HeroEvent } from "./hero-events";

/** The landing story, in order. Times are how long each phase lasts (ms). */
type Phase = "flow" | "alert" | "hold" | "locked" | "pause" | "open";
const NEXT: Record<Phase, Phase> = { flow: "alert", alert: "hold", hold: "locked", locked: "pause", pause: "open", open: "flow" };
const TIME: Record<Phase, number> = { flow: 3200, alert: 1600, hold: 1500, locked: 2600, pause: 1200, open: 600 };

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return reduced;
}

/** Animate a number from `from` to `to` over `ms` while `active`. */
function useTween(active: boolean, from: number, to: number, ms: number) {
  const [v, setV] = useState(from);
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      setV(from + (to - from) * k);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, from, to, ms]);
  return v;
}

export interface Story { phase: Phase; frozen: boolean }

/** Big latch telling the freeze story in a loop. Visitors can hold the pill to run it by hand (local only, nothing is sent). */
export function HeroLatch({ events, onStory }: { events: HeroEvent[]; onStory?: (s: Story) => void }) {
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<Phase>("flow");

  // A visitor holding the pill takes over; letting go early springs back and the loop carries on.
  const hold = useHold((reset) => { reset(); setPhase("locked"); }, phase !== "locked" && phase !== "pause" && phase !== "open");
  const manual = hold.progress > 0;

  // Auto loop, paused while a visitor is holding the pill.
  useEffect(() => {
    if (reduced || manual) return;
    const t = setTimeout(() => setPhase((p) => NEXT[p]), TIME[phase]);
    return () => clearTimeout(t);
  }, [phase, reduced, manual]);

  const autoHold = useTween(phase === "hold" && !manual, 0, 1, TIME.hold);
  const autoOpen = useTween(phase === "open", 1, 0, TIME.open);


  const frozen = phase === "locked" || phase === "pause";
  const progress = manual ? hold.progress : phase === "hold" ? autoHold : phase === "open" ? autoOpen : frozen ? 1 : 0;
  const red = phase === "alert" || (phase === "hold" && !manual);

  useEffect(() => { onStory?.({ phase, frozen }); }, [phase, frozen, onStory]);

  const blocked = events.find((e) => e.kind === "block");
  const label = frozen ? "Frozen ✓" : phase === "open" ? "Unfreezing…" : progress > 0 ? "Keep holding…" : "Hold to freeze";

  return (
    <div className={`lp-latch${frozen ? " frozen" : ""}`} data-phase={phase}>
      <div className="lp-latch-stage">
        <Latch size={320} glow breath={phase === "flow"} frozen={frozen} progress={progress} cut="var(--bg)"
          label={frozen ? "Custos latch, frozen" : "Custos latch, open"} />
        {!reduced && (
          <svg className="lp-dots-layer" viewBox="0 0 120 120" aria-hidden="true">
            {phase === "flow" && [0, 1, 2].map((i) => <circle key={i} className="lp-dot out" cx={66} cy={60} r={2.6} style={{ animationDelay: `${i * 0.7}s` }} />)}
            {red && <circle className="lp-dot red" cx={66} cy={60} r={3.2} />}
            {phase === "locked" && <circle className="lp-dot bounce" cx={150} cy={60} r={3.2} />}
          </svg>
        )}
      </div>
      <button type="button" className={`lp-hold${frozen ? " frozen" : ""}`} style={{ "--p": progress } as React.CSSProperties}
        aria-label="Hold to try the freeze (demo, nothing is sent)" {...hold.handlers}>
        <span className="hold-fill" aria-hidden="true" />
        <span className="hold-text">{label}</span>
      </button>
      <p className="sr-only-label" aria-live="polite">
        {phase === "alert" ? `Agent tried to pay ${blocked ? blocked.amount : "an unknown seller"}.` : frozen ? "Vault frozen. The payment bounced off." : ""}
      </p>
    </div>
  );
}
