/** Temporary body for screens that are not built yet. Removed as each one lands. */
export function Pending({ screen }: { screen: string }) {
  return (
    <div className="content">
      <div className="card" style={{ padding: 24, color: "var(--muted)", fontSize: 13.5 }}>The {screen} screen is not built yet.</div>
    </div>
  );
}
