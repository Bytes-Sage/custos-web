// Server-side proxy for the agent's POST routes, so AGENT_API_TOKEN never reaches the browser.
// Because these calls spend from the vault, hiding the token is not enough:
//   - DEMO_PASSCODE set: the caller must send it.
//   - not set: only a request to localhost in development is allowed. Otherwise actions are off.
import { createHash, timingSafeEqual } from "node:crypto";

const PATHS: Record<string, string> = { tasks: "/tasks", attack: "/attack" };
const digest = (s: string) => createHash("sha256").update(s).digest();
const fail = (status: number, message: string) => Response.json({ message }, { status });

export async function POST(request: Request, ctx: RouteContext<"/api/agent/[action]">) {
  const { action } = await ctx.params;
  const path = PATHS[action];
  if (!path) return fail(404, "Unknown action.");

  // Same-origin JSON only, so another website cannot trigger a spend from a visitor's browser.
  const origin = request.headers.get("origin");
  const host = request.headers.get("host") ?? "";
  if (!request.headers.get("content-type")?.startsWith("application/json")) return fail(415, "Send JSON.");
  if (origin && new URL(origin).host !== host) return fail(403, "Cross-site requests are not allowed.");

  const passcode = process.env.DEMO_PASSCODE;
  if (passcode) {
    if (!timingSafeEqual(digest(request.headers.get("x-demo-passcode") ?? ""), digest(passcode))) {
      await new Promise((r) => setTimeout(r, 750)); // slows guessing
      return fail(401, "Enter the demo passcode to run the agent.");
    }
  } else if (process.env.NODE_ENV === "production" || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) {
    return fail(403, "Running the agent is switched off here. Set DEMO_PASSCODE to enable it.");
  }

  let body: unknown = {};
  if (action === "tasks") {
    const prompt = String(((await request.json().catch(() => null)) as { prompt?: unknown } | null)?.prompt ?? "").trim();
    if (!prompt || prompt.length > 500) return fail(400, "Write a task of 1 to 500 characters.");
    body = { prompt };
  } // attack: no caller-supplied seller or amount, the agent's defaults are used

  const api = process.env.AGENT_API_URL ?? process.env.NEXT_PUBLIC_AGENT_API ?? "http://localhost:4000";
  const token = process.env.AGENT_API_TOKEN;
  try {
    const res = await fetch(`${api}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(120_000),
    });
    if (res.status === 401) return fail(502, "The agent refused the server's API token. Check AGENT_API_TOKEN.");
    return new Response(await res.text(), { status: res.status, headers: { "content-type": "application/json" } });
  } catch {
    return fail(502, "The agent service isn’t reachable.");
  }
}
