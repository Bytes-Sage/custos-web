"use client";
import { setTheme, useTheme, type Theme } from "@/lib/theme";

// The swatches preview other themes, so these colours are fixed on purpose.
const DOTS: [Theme, string, string][] = [
  ["obsidian", "Obsidian", "#0B0D12"],
  ["ivory", "Ivory", "#F7F6F2"],
  ["lattice", "Lattice", "linear-gradient(135deg,#07111A 50%,#22D3EE 50%)"],
];

export function ThemeDots() {
  const theme = useTheme();
  return (
    <div role="group" aria-label="Theme" className="theme-dots">
      {DOTS.map(([id, name, bg]) => (
        <button key={id} type="button" aria-label={`${name} theme`} aria-pressed={theme === id} style={{ background: bg }} onClick={() => setTheme(id)} />
      ))}
    </div>
  );
}

const CARDS = [
  { id: "obsidian", name: "Obsidian", sub: "Default · dark", bg: "#0B0D12", surface: "#141821", line: "#232836", accent: "#34D399", hi: "#34D399", text: "#E6E8EE", muted: "#8A90A0" },
  { id: "ivory", name: "Ivory", sub: "Light", bg: "#F7F6F2", surface: "#FFFFFF", line: "#E4E2DB", accent: "#0F766E", hi: "#0F766E", text: "#14161A", muted: "#6B6F78" },
  { id: "lattice", name: "Lattice", sub: "Bold · dark", bg: "#07111A", surface: "#0E1C28", line: "#1C3142", accent: "#22D3EE", hi: "#F5B544", text: "#E6F1F7", muted: "#7E95A6" },
] as const;

/** Settings → Theme. `sample` is the vault balance shown inside each preview. */
export function ThemeCards({ sample }: { sample?: string }) {
  const theme = useTheme();
  return (
    <div className="theme-grid">
      {CARDS.map((t) => {
        const bar = (opacity: number) => <span style={{ height: 5, borderRadius: 3, background: t.muted, opacity }} />;
        const box = { borderRadius: 6, background: t.surface, border: `1px solid ${t.line}` };
        return (
          <button key={t.id} type="button" className="theme-card" aria-pressed={theme === t.id} onClick={() => setTheme(t.id)}>
            <span className="theme-wide" style={{ height: 118, borderRadius: 10, background: t.bg, border: `1px solid ${t.line}`, overflow: "hidden" }}>
              <span style={{ width: "26%", borderRight: `1px solid ${t.line}`, padding: "10px 8px", display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{ width: 16, height: 16, borderRadius: 5, background: t.accent }} />
                {bar(0.6)}{bar(0.35)}{bar(0.35)}
              </span>
              <span style={{ flex: 1, minWidth: 0, padding: 10, display: "flex", flexDirection: "column", gap: 8 }}>
                <span style={{ ...box, flex: 1, borderRadius: 7, padding: 8, display: "flex", alignItems: "center", gap: 8 }}>
                  <svg width="22" height="26" viewBox="0 0 176 196" aria-hidden="true" style={{ flex: "0 0 auto" }}>
                    <path d="M88 14 L152 40 V96 C152 142 124 168 88 182 C52 168 24 142 24 96 V40 Z" fill="none" stroke={t.accent} strokeWidth="10" />
                  </svg>
                  <span className="mono" style={{ fontSize: 13, fontWeight: 600, color: t.text }}>{sample ?? ""}</span>
                </span>
                <span style={{ display: "flex", gap: 6 }}>
                  <span style={{ ...box, flex: 1, height: 22 }} /><span style={{ ...box, flex: 1, height: 22 }} />
                  <span style={{ width: 22, height: 22, borderRadius: 6, background: t.hi }} />
                </span>
              </span>
            </span>
            <span className="theme-compact" style={{ height: 84, borderRadius: 10, background: t.bg, border: `1px solid ${t.line}`, padding: 8, flexDirection: "column", gap: 6 }}>
              <span style={{ ...box, flex: 1, borderRadius: 7, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg width="18" height="20" viewBox="0 0 176 196" aria-hidden="true"><path d="M88 14 L152 40 V96 C152 142 124 168 88 182 C52 168 24 142 24 96 V40 Z" fill="none" stroke={t.accent} strokeWidth="12" /></svg>
              </span>
              <span style={{ display: "flex", gap: 4 }}>
                <span style={{ ...box, flex: 1, height: 12, borderRadius: 4 }} />
                <span style={{ width: 12, height: 12, borderRadius: 4, background: t.hi }} />
              </span>
            </span>
            <span className="theme-foot">
              <span>
                <span className="theme-name">{t.name}</span>
                <span className="theme-sub">{t.sub}</span>
              </span>
              <span className="theme-check">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
