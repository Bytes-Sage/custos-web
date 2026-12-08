"use client";
import { useState } from "react";
import { Latch } from "@/components/latch";
import { latchFor, useHold } from "@/components/vault/freeze";

/** "Your phone is the brake": hold on the phone mock and both latches close. A local demo, nothing is sent. */
export function PhoneBrake() {
  const [frozen, setFrozen] = useState(false);
  const hold = useHold((reset) => { reset(); setFrozen((f) => !f); }, true);
  const look = latchFor(frozen, hold.progress);
  const state = frozen ? "Frozen by phone" : "Active";

  return (
    <section className="lp-brake">
      <div className="lp-wrap lp-brake-inner">
        <div className="lp-brake-copy">
          <div className="lp-eyebrow">Guardian phone</div>
          <h2>Your phone is the brake.</h2>
          <p>Link your phone with one QR scan. Its key can only freeze, never spend. Hold the button on the phone to try it.</p>
        </div>
        <div className={`lp-brake-demo${frozen ? " frozen" : ""}`}>
          <div className="lp-phone" aria-label="Phone app mock">
            <div className="lp-phone-notch" aria-hidden="true" />
            <div className="lp-phone-top"><Latch size={18} frozen={frozen} cut="var(--surface)" label="Custos" /><span>Custos</span></div>
            <div className="lp-phone-latch"><Latch size={120} glow cut="var(--surface)" {...look} label={`Phone: ${state}`} /></div>
            <span className={`lp-mini-chip${frozen ? " frozen" : ""}`}>{frozen ? "❄ Frozen" : "● Active"}</span>
            <button type="button" className={`lp-hold small${frozen ? " frozen" : ""}`} style={{ "--p": hold.progress } as React.CSSProperties}
              aria-label={frozen ? "Hold to unfreeze (demo)" : "Hold to freeze (demo)"} {...hold.handlers}>
              <span className="hold-fill" aria-hidden="true" />
              <span className="hold-text">{hold.progress > 0 ? "Keep holding…" : frozen ? "Hold to unfreeze" : "Hold to freeze"}</span>
            </button>
          </div>
          <div className="lp-link" aria-hidden="true"><span /><span /><span /></div>
          <div className="lp-dash" aria-label="Dashboard mock">
            <div className="lp-dash-bar"><i /><i /><i /><span>Custos · Vault</span></div>
            <div className="lp-dash-body">
              <Latch size={96} glow cut="var(--surface)" {...look} label={`Dashboard: ${state}`} />
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <span className={`lp-mini-chip${frozen ? " frozen" : ""}`}>{frozen ? "❄ Frozen by phone" : "● Active"}</span>
                <div className="lp-dash-lines" aria-hidden="true"><span /><span /><span /></div>
              </div>
            </div>
            {frozen && <div className="lp-dash-banner">Agent paused. Payments are blocked until you unfreeze.</div>}
          </div>
        </div>
      </div>
      <p className="sr-only-label" aria-live="polite">{frozen ? "Both latches are frozen." : ""}</p>
    </section>
  );
}
