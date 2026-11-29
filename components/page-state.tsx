import Link from "next/link";
import { Icon } from "./icon";
import { ErrorCard, SkeletonRows } from "./ui";

/** Loading, agent-offline and nothing-yet states for list screens. Returns null when there is data. */
export function listState({ loaded, error, retry, count }: { loaded: boolean; error: Error | null; retry: () => void; count: number }) {
  if (!loaded && error) {
    return <div style={{ padding: 16 }}><ErrorCard title="Can’t reach the agent service" text="Your money is safe in the vault. This list comes back as soon as the agent does." details={error.message} onRetry={retry} /></div>;
  }
  if (!loaded) return <SkeletonRows rows={4} />;
  if (count === 0) {
    return (
      <div className="empty">
        <div style={{ fontSize: 18, fontWeight: 600, letterSpacing: "-0.02em" }}>Your agent hasn’t paid anyone yet</div>
        <div style={{ fontSize: 13.5, color: "var(--muted)" }}>Run a task to see Custos in action.</div>
        <Link href="/app/run" className="empty-action"><Icon name="run-agent" size={14} />Run a task</Link>
      </div>
    );
  }
  return null;
}
