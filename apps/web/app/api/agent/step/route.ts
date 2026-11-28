import Anthropic from "@anthropic-ai/sdk";
import { PAID_TOOLS } from "@/lib/agent-tools";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * One turn of the demo AI agent. The browser runs the loop: it sends the conversation
 * here, gets Claude's next message back, executes any tool calls itself (paying with the
 * agent key over x402), and sends the results on the next turn. The server never holds
 * the agent key and never pays.
 */
const SYSTEM = `You are a research agent with a small spending budget. Every tool you call costs real (test) stablecoins, paid from your owner's Leash vault on Avalanche.
Your owner set on-chain rules: a per-payment cap, a daily budget, a list of merchants you may pay, and an approval threshold above which they must approve the payment themselves.
Use the fewest paid calls that answer the task well. If a payment is refused or waits for approval, do not retry it; say what happened and continue with what you have.
Finish with a short answer for the user that also lists what you paid for.`;

const MAX_MESSAGES = 40;
const hits = new Map<string, { n: number; reset: number }>();

function rateLimited(ip: string) {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now > h.reset) {
    hits.set(ip, { n: 1, reset: now + 60_000 });
    return false;
  }
  h.n += 1;
  return h.n > 20;
}

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY || process.env.LEASH_LLM_AGENT === "off") {
    return Response.json({ error: "The AI agent is not enabled on this deployment" }, { status: 501 });
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (rateLimited(ip)) return Response.json({ error: "Too many requests, wait a minute" }, { status: 429 });

  const body = (await req.json().catch(() => null)) as { messages?: Anthropic.Beta.BetaMessageParam[] } | null;
  const messages = body?.messages;
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > MAX_MESSAGES) {
    return Response.json({ error: "Send 1-40 messages" }, { status: 400 });
  }

  const client = new Anthropic();
  try {
    const msg = (await client.beta.messages.create({
      model: process.env.ANTHROPIC_MODEL || "claude-opus-5-5",
      max_tokens: 4096,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium" },
      system: SYSTEM,
      tools: PAID_TOOLS.map((t) => ({
        name: t.name,
        description: t.description,
        input_schema: t.input_schema,
        strict: true,
      })),
      tool_choice: { type: "auto" },
      messages,
    } as unknown as Anthropic.Beta.MessageCreateParamsNonStreaming)) as Anthropic.Beta.BetaMessage;
    // Return the full content (thinking blocks included) so the browser can send it back unchanged.
    return Response.json({ content: msg.content, stop_reason: msg.stop_reason, model: msg.model });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return Response.json({ error: "Claude is rate limited, try again shortly" }, { status: 429 });
    if (err instanceof Anthropic.APIError) return Response.json({ error: `Claude error: ${err.message}` }, { status: 502 });
    throw err;
  }
}
