import { ICONS, type IconName } from "@/lib/icons.gen";

export function Icon({ name, size = 18, stroke = 1.6, className }: { name: IconName; size?: number; stroke?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true" className={className} style={{ flex: "0 0 auto" }}
      dangerouslySetInnerHTML={{ __html: ICONS[name] }} />
  );
}
