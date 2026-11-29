// mandate.json (unsigned, written here) and mandate.signed.json (written by custos-pq).
// Field names and string/number types match contracts/script/SeedDemo.s.sol and pq/mandate/mandate.go.
// The post-quantum private key never enters the browser: it stays with `custos-pq sign`.
import { getAddress, isAddress, isHex, type Address, type Hex } from "viem";

export interface MandateFile {
  chainId: string; vault: Address; agent: Address; token: Address; maxPerPayment: string; maxPerDay: string;
  expiry: number; minSellerScore: number; sellers: Address[]; nonce: string;
}

export interface SignedMandate { mandate: MandateFile; mandateHash: Hex; pqPublicKey: Hex; pqPublicKeyHash: Hex; pqSignature: Hex }

/** The contract requires the allow-list in strictly ascending order. */
export const sortAddresses = (list: Address[]) => [...list].sort((a, b) => (BigInt(a) < BigInt(b) ? -1 : 1));

export function parseSigned(text: string, expected: { chainId: number; vault: Address; agent: Address; token: Address; nonce: bigint }): SignedMandate {
  let json: Record<string, unknown>;
  try { json = JSON.parse(text) as Record<string, unknown>; } catch { throw new Error("That file is not valid JSON."); }
  if ("secretKey" in json) throw new Error("This is your private key file. It was not used or sent anywhere. Upload mandate.signed.json instead.");
  const m = json.mandate as MandateFile | undefined;
  if (!m || !isHex(json.mandateHash) || !isHex(json.pqPublicKey) || !isHex(json.pqSignature) || !isHex(json.pqPublicKeyHash)) {
    throw new Error("This is not a signed rules file. Upload the mandate.signed.json that custos-pq wrote.");
  }
  const same = (a: unknown, b: Address) => typeof a === "string" && isAddress(a) && getAddress(a) === getAddress(b);
  if (String(m.chainId) !== String(expected.chainId)) throw new Error(`These rules are for chain ${m.chainId}, not ${expected.chainId}.`);
  if (!same(m.vault, expected.vault)) throw new Error("These rules are for a different vault.");
  if (!same(m.agent, expected.agent)) throw new Error("These rules name a different agent than the vault has now.");
  if (!same(m.token, expected.token)) throw new Error("These rules use a different token than the vault.");
  if (!/^\d+$/.test(m.maxPerPayment) || !/^\d+$/.test(m.maxPerDay) || !/^\d+$/.test(m.nonce) || !Number.isInteger(m.expiry) || !Array.isArray(m.sellers) || !m.sellers.every((s) => isAddress(s))) {
    throw new Error("The rules inside this file are malformed.");
  }
  if (BigInt(m.nonce) <= expected.nonce) throw new Error(`These rules use nonce ${m.nonce}, which the vault has already passed (${expected.nonce}). Download new ones.`);
  return json as unknown as SignedMandate;
}
