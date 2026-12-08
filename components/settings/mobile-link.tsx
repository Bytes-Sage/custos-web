"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { getAddress, isAddress, parseEther, formatEther, zeroAddress, type Address } from "viem";
import { useBalance, useSendTransaction } from "wagmi";
import { Latch } from "@/components/latch";
import { CopyChip } from "@/components/copy-button";
import { VAULT, deployment } from "@/lib/chain";
import { AGENT_API, CHAIN_ID, RPC_URL } from "@/lib/env";
import { useWallet } from "@/lib/hooks";
import { shortAddr } from "@/lib/ui";
import { useGuardian, useVaultActions, useVaultState } from "@/lib/vault";
import { toast } from "@/components/toast";

/** Gas sent to the phone's guardian key in one click. A freeze costs well under 0.001 at 1 gwei. */
const GAS_TOPUP = "0.01";
/** Below this the phone may not be able to pay for a freeze. */
const LOW_GAS = parseEther("0.002");

/** What the phone reads from the QR code. It must still check the vault on-chain against its own built-in factory. */
export function linkUri() {
  const q = new URLSearchParams({ v: "1", chain: String(CHAIN_ID), vault: VAULT, factory: deployment.CustosFactory, rpc: RPC_URL, api: AGENT_API });
  return `custos://link?${q}`;
}

const isLocal = (url: string) => /\/\/(localhost|127\.|0\.0\.0\.0)/.test(url);

function Qr({ value }: { value: string }) {
  const [svg, setSvg] = useState<string>();
  useEffect(() => {
    let live = true;
    QRCode.toString(value, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#ffffff" } })
      .then((s) => live && setSvg(s));
    return () => { live = false; };
  }, [value]);
  // Always black on white so phone cameras read it in every theme.
  return (
    <div role="img" aria-label="QR code to link the Custos phone app to this vault"
      style={{ width: 176, height: 176, flex: "0 0 auto", padding: 8, borderRadius: 14, background: "#fff" }}
      dangerouslySetInnerHTML={svg ? { __html: svg } : undefined} />
  );
}

/** Settings → Mobile: link the phone app as a freeze-only guardian. */
export function MobileLink() {
  const { vault } = useVaultState();
  const wallet = useWallet();
  const actions = useVaultActions();
  const send = useSendTransaction();
  const [text, setText] = useState("");
  const [armed, setArmed] = useState(false);

  const g = useGuardian();
  const guardian = g.guardian && g.guardian !== zeroAddress ? g.guardian : undefined;
  const gas = useBalance({ address: guardian, chainId: CHAIN_ID, query: { enabled: !!guardian, refetchInterval: 15_000 } });
  const allowed = wallet.isOwner && !wallet.wrongNetwork && !actions.pending;
  const busy = actions.pending === "wallet" ? "Confirm in your wallet…" : actions.pending === "chain" ? "Waiting for the network…" : null;
  const uri = linkUri();

  /** The pasted phone address, or why it can't be used. */
  const parsed: { address?: Address; error?: string } = (() => {
    const t = text.trim();
    if (!t) return {};
    if (!isAddress(t, { strict: false })) return { error: "That isn't a valid address. Copy it from the phone app." };
    const a = getAddress(t);
    const same = (b?: string) => !!b && b.toLowerCase() === a.toLowerCase();
    if (same(wallet.owner)) return { error: "That's the owner wallet. Use the phone's own guardian address." };
    if (same(vault?.agent)) return { error: "That's the agent key. The guardian must be a separate key on your phone." };
    if (same(VAULT)) return { error: "That's the vault itself." };
    if (same(guardian)) return { error: "This phone is already linked." };
    return { address: a };
  })();

  const link = async () => {
    if (!parsed.address) return;
    if (await actions.setGuardian(parsed.address)) setText("");
  };
  const unlink = async () => {
    if (!armed) return setArmed(true);
    await actions.setGuardian(zeroAddress);
    setArmed(false);
  };
  const topUp = async () => {
    if (!guardian) return;
    try {
      await send.mutateAsync({ to: guardian, value: parseEther(GAS_TOPUP), chainId: CHAIN_ID });
      toast("ok", `Sent ${GAS_TOPUP} tQDAY to the phone`, "It can now pay for a freeze");
    } catch (e) {
      const m = (e as Error).message;
      toast("block", "Gas wasn't sent", /user rejected|denied/i.test(m) ? "You cancelled in your wallet. Nothing changed." : m.split("\n")[0]);
    }
  };

  const note = !wallet.connected ? "Connect the owner wallet to link a phone."
    : wallet.wrongNetwork ? "Switch network to link a phone."
    : !wallet.isOwner ? `Only the owner can link a phone.${wallet.owner ? ` Connect ${shortAddr(wallet.owner)}.` : ""}` : null;
  const low = gas.data && gas.data.value < LOW_GAS;

  if (!g.loading && !g.supported) {
    return (
      <section id="mobile" className="set-section">
        <div className="set-head"><h3>Mobile</h3><span className="streaming off"><i />Not available</span></div>
        <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>
          This vault was created before phone linking existed (it has no guardian role). Create a new vault from the updated factory to link a phone.
        </p>
      </section>
    );
  }

  return (
    <section id="mobile" className="set-section">
      <div className="set-head">
        <h3>Mobile</h3>
        <span className={`streaming${guardian ? "" : " off"}`}><i />{guardian ? "Phone linked" : "No phone linked"}</span>
      </div>
      <p style={{ margin: "0 0 16px", fontSize: 13, color: "var(--muted)" }}>
        The Custos phone app can <b style={{ color: "var(--text)" }}>only freeze</b> this vault. It can never unfreeze, withdraw, change rules or pay.
        Unfreezing always needs this owner wallet.
      </p>

      <div style={{ display: "flex", gap: 20, flexWrap: "wrap", alignItems: "flex-start" }}>
        <div className="link-latch">
          <Latch size={84} linking={!guardian} linkProgress={guardian ? 1 : parsed.address ? 0.66 : 0.33} glow={!!guardian} glowOpacity={0.24}
            cut="var(--surface)" label={guardian ? "Phone linked" : parsed.address ? "Linking, step 3 of 4" : "Linking, waiting for the phone"} />
          <span>{guardian ? "Linked" : parsed.address ? "Ready to link" : "Waiting for the phone…"}</span>
        </div>
        <Qr value={uri} />
        <ol style={{ flex: 1, minWidth: 220, margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.6, color: "var(--text-2)" }}>
          <li>Open the Custos app on your phone and tap <b>Link your vault</b>.</li>
          <li>Scan this code. The app makes a freeze-only <b>guardian key</b> that never leaves the phone.</li>
          <li>Copy the guardian address the app shows and paste it below.</li>
          <li>Send the phone a little tQDAY so it can pay for a freeze.</li>
        </ol>
      </div>
      {isLocal(RPC_URL) && (
        <p role="note" style={{ margin: "12px 0 0", fontSize: 12.5, color: "var(--refund)" }}>
          This page uses a local network ({RPC_URL}). A phone can&apos;t reach 127.0.0.1. Enter your computer&apos;s Wi-Fi address in the app instead.
        </p>
      )}

      <dl className="set-list" style={{ marginTop: 16 }}>
        <div><dt>Guardian</dt><dd className="mono">{guardian ? <CopyChip value={guardian} label="Guardian address" className="copy-chip boxed">{shortAddr(guardian)}</CopyChip> : "None"}</dd></div>
        {guardian && (
          <div>
            <dt>Phone gas</dt>
            <dd className="mono" style={low ? { color: "var(--blocked-hi)" } : undefined}>
              {gas.data ? `${Number(formatEther(gas.data.value)).toFixed(4)} tQDAY${low ? " · too low to freeze" : ""}` : "…"}
            </dd>
          </div>
        )}
      </dl>

      <div className="danger-row" style={{ padding: "14px 0 0", borderTop: 0 }}>
        <div className="withdraw-amount" style={{ flex: 1, minWidth: 240 }}>
          <input type="text" spellCheck={false} placeholder="0x… guardian address from the phone" aria-label="Guardian address from the phone app"
            style={{ width: "100%", textAlign: "left" }} value={text} disabled={!allowed} aria-invalid={!!parsed.error}
            onChange={(e) => setText(e.target.value)} />
        </div>
        <button type="button" className="danger-btn" disabled={!allowed || !parsed.address} title={note ?? "Calls setGuardian(address) on the vault contract"} onClick={() => void link()}>
          {busy && parsed.address ? busy : guardian ? "Replace phone" : "Link phone"}
        </button>
      </div>
      {parsed.error && <div className="danger-text" role="alert" style={{ color: "var(--blocked-hi)", marginTop: 6 }}>{parsed.error}</div>}

      {guardian && (
        <div className="danger-row" style={{ padding: "14px 0 0", borderTop: 0 }}>
          <button type="button" className="danger-btn" disabled={!wallet.connected || wallet.wrongNetwork || send.isPending} title="Sends tQDAY from your connected wallet to the guardian address" onClick={() => void topUp()}>
            {send.isPending ? "Confirm in your wallet…" : `Send ${GAS_TOPUP} tQDAY to phone`}
          </button>
          <button type="button" className={`danger-btn red${armed ? " armed" : ""}`} disabled={!allowed} title={note ?? "Calls setGuardian(0x0): the phone can no longer freeze"}
            onClick={() => void unlink()} onBlur={() => setArmed(false)}>
            {armed ? busy ?? "Click again to unlink" : "Unlink phone (lost or stolen)"}
          </button>
        </div>
      )}
      {note && <div style={{ marginTop: 12, fontSize: 12.5, color: "var(--text-2)" }}>{note}</div>}
    </section>
  );
}
