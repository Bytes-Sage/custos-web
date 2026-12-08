"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useBlockNumber } from "wagmi";
import { Logo } from "@/components/logo";
import { Latch } from "@/components/latch";
import { CHAIN_ID } from "@/lib/env";
import { HeroLatch, type Story } from "./hero-latch";
import { PhoneBrake } from "./phone-brake";
import { useHeroEvents, type HeroEvent } from "./hero-events";

const HOW = [
  ["Fund vault", "Put tUSD8 in your Custos vault."],
  ["Set & sign rules", "Caps, sellers and expiry, signed with ML-DSA-65."],
  ["Agent pays through escrow", "Money is held until the seller delivers."],
  ["Reputation updates", "Every outcome becomes an on-chain review."],
];

const MARKS = {
  ok: { color: "var(--ok)", path: <path d="M5 12.5l4.5 4.5L19 7.5" /> },
  block: { color: "var(--blocked)", path: <path d="M6 6l12 12M18 6L6 18" /> },
  refund: { color: "var(--refund)", path: <path d="M9 7L4 12l5 5M4 12h11a5 5 0 0 0 0-10" /> },
  frozen: { color: "var(--frozen)", path: <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" /> },
};

type Card = Omit<HeroEvent, "kind"> & { kind: keyof typeof MARKS };

const Arrow = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);

function EventCard({ event, on }: { event: Card; on: boolean }) {
  const m = MARKS[event.kind];
  return (
    <div className={`lp-event${on ? " on" : ""}`} style={{ "--c": m.color } as React.CSSProperties}>
      <span className="lp-event-icon">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{m.path}</svg>
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="lp-event-title"><span>{event.verb}</span> <span className="mono">{event.amount}</span></div>
        <div className="lp-event-sub">{event.sub}</div>
      </div>
    </div>
  );
}

export function Landing() {
  const events = useHeroEvents();
  const block = useBlockNumber({ chainId: CHAIN_ID, query: { refetchInterval: 15_000 } });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 2400);
    return () => clearInterval(t);
  }, []);
  const step = tick % 3;
  const [story, setStory] = useState<Story>({ phase: "flow", frozen: false });
  const onStory = useCallback((s: Story) => setStory(s), []);

  // Story cards: a real payment, the real blocked attempt (or a plain line), then the freeze.
  const paid = events.find((e) => e.kind === "ok");
  const blockedEvent = events.find((e) => e.kind === "block");
  const cards: Card[] = [
    ...(paid ? [paid] : []),
    blockedEvent ? { ...blockedEvent, verb: "Agent tried" } : { kind: "block", verb: "Agent tried", amount: "to pay an unknown seller", sub: "Not in your rules" },
    { kind: "frozen", verb: "Frozen by your phone", amount: "", sub: "The payment bounced off" },
  ];
  const current = story.frozen ? cards.length - 1 : story.phase === "alert" || story.phase === "hold" ? cards.length - 2 : paid ? 0 : -1;
  const stepOn = (j: number) => j === 0 || j === (step + 1) % 4;

  return (
    <div className="lp">
      <header className="lp-header">
        <div className="lp-wrap lp-nav">
          <Link href="/" className="lp-brand"><Logo size={32} /><span>Custos</span></Link>
          <nav>
            <a href="#features" className="web-only">Features</a>
            <a href="#how" className="web-only">How it works</a>
            <a href="#github" className="web-only">GitHub</a>
            <Link href="/app" className="lp-launch-small">Launch app</Link>
          </nav>
        </div>
      </header>

      <section className="lp-hero">
        <div className="lp-hero-glow" aria-hidden="true" />
        <div className="lp-hero-grid" aria-hidden="true" />
        <div className="lp-wrap lp-hero-inner">
          <div className="lp-copy">
            <span className="lp-badge web-only"><span className={`live-dot${block.data === undefined || block.isError ? " off" : ""}`} />Live on QDay Aevum testnet</span>
            <h1>Your agent spends.<br /><span>Custos guards.</span></h1>
            <p>Escrow, on-chain reputation and hard limits for AI agent payments on QDay.</p>
            <div className="lp-actions">
              <Link href="/app" className="lp-primary">Launch app<Arrow /></Link>
              <a href="#how" className="lp-ghost">
                <span className="lp-play"><svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" /></svg></span>
                Watch demo
              </a>
            </div>
            <div className="lp-stats web-only">
              <div><b>100%</b><span>payments through escrow</span></div>
              <div><b>Auto</b><span>cut-off for low-reputation sellers</span></div>
              <div><b>ML-DSA-65</b><span>rules checked before every payment</span></div>
            </div>
          </div>

          <div className="lp-visual">
            <HeroLatch events={events} onStory={onStory} />
            <div className="lp-events">
              {cards.map((e, i) => <EventCard key={`${e.kind}-${i === current}`} event={e} on={i === current} />)}
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="lp-wrap lp-features">
        <div className="lp-eyebrow">Three layers of protection</div>
        <h2>
          <span className="web-only">Trust that’s enforced by the contract, not by the agent.</span>
          <span className="mob-only">Trust enforced by the contract, not the agent.</span>
        </h2>
        <div className="lp-feature-grid">
          <article className="lp-feat" style={{ "--c": "var(--escrow)" } as React.CSSProperties}>
            <span className="lp-feat-icon"><Latch size={26} linking linkProgress={0.66} color="var(--c)" label="Escrow" /></span>
            <div>
              <h3>Escrow</h3>
              <p className="web-only">Agents can’t be cheated. Every payment is held until the seller delivers. No delivery means an automatic refund.</p>
              <p className="mob-only">Agents can’t be cheated. Money is held until the seller delivers, or refunded.</p>
            </div>
            <div className="lp-feat-foot mono web-only"><span style={{ color: "var(--c)" }}>●</span>Paid → Delivered → Released</div>
          </article>
          <article className="lp-feat accent" style={{ "--c": "var(--accent)" } as React.CSSProperties}>
            <span className="lp-feat-icon"><Latch size={26} color="var(--c)" cut="transparent" label="Reputation" /></span>
            <div>
              <h3>Reputation</h3>
              <p className="web-only">Bad sellers get cut off. Every escrow outcome becomes an on-chain review, and low-reputation sellers are cut off automatically.</p>
              <p className="mob-only">Every escrow becomes an on-chain review. Low-reputation sellers are cut off automatically.</p>
            </div>
            <div className="lp-dots web-only" aria-hidden="true">
              {["ok", "ok", "ok", "refund", "ok", "blocked"].map((c, i) => <span key={i} style={{ background: `var(--${c})` }} />)}
            </div>
          </article>
          <article className="lp-feat" style={{ "--c": "var(--refund)" } as React.CSSProperties}>
            <span className="lp-feat-icon"><Latch size={26} progress={0.55} color="var(--c)" label="Limits" /></span>
            <div>
              <h3>Limits + PQ</h3>
              <p className="web-only">Rules that can’t be bent, signed with ML-DSA-65. Per-payment cap, daily cap, expiry and an instant freeze.</p>
              <p className="mob-only">Rules that can’t be bent, signed with ML-DSA-65.</p>
            </div>
            <div className="lp-feat-foot mono web-only">per payment · per day · expiry · freeze</div>
          </article>
        </div>
      </section>

      <PhoneBrake />

      <section id="how" className="lp-how">
        <div className="lp-wrap">
          <h2>How it works</h2>
          <div style={{ position: "relative" }}>
            <div className="lp-flow" aria-hidden="true" />
            <ol>
              {HOW.map(([title, sub], j) => (
                <li key={title}>
                  <div className="lp-step-rail">
                    <span className={`lp-step-num${stepOn(j) ? " on" : ""}`}>{j + 1}</span>
                    {j < HOW.length - 1 && <span className="lp-step-line" />}
                  </div>
                  <div className="lp-step-text"><b>{title}</b><span>{sub}</span></div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <footer id="github" className="lp-wrap lp-footer">
        <span>Built on QDay Aevum · tUSD8 · ERC-8004-style reputation</span>
        <div><a href="#github">GitHub</a><a href="#how">Demo video</a></div>
      </footer>
    </div>
  );
}
