import { Latch } from "./latch";

/** The Custos logo is the latch. Closed and ice-blue when the vault is frozen. */
export function Logo({ size = 34, frozen = false }: { size?: number; frozen?: boolean }) {
  return <Latch size={size} frozen={frozen} label={frozen ? "Custos logo, vault frozen" : "Custos logo"} />;
}
