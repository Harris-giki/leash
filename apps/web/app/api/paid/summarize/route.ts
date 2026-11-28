import Anthropic from "@anthropic-ai/sdk";
import { paid, preflight } from "@/lib/server/paid";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const OPTIONS = preflight;

const MAX_INPUT = 12_000;

function extractive(text: string) {
  const sentences = text.replace(/\s+/g, " ").match(/[^.!?]+[.!?]+/g) ?? [text];
  return sentences.slice(0, 3).join(" ").trim();
}

export const POST = paid({ price: "$0.05", description: "Summarize text with Claude" }, async (req) => {
  const body = (await req.json().catch(() => null)) as { text?: string } | null;
  const text = body?.text?.trim();
  if (!text) return Response.json({ error: 'Send JSON {"text": "..."}' }, { status: 400 });
  if (text.length > MAX_INPUT) {
    return Response.json({ error: "Text is longer than " + MAX_INPUT + " characters" }, { status: 413 });
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ summary: extractive(text), engine: "extractive" });
  }

  const client = new Anthropic();
  try {
    const msg = await client.beta.messages.create({
      model: process.env.ANTHROPIC_MODEL || "claude-opus-5-5",
      max_tokens: 1024,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: "Summarize the user's text in at most three plain sentences. Reply with the summary only.",
      messages: [{ role: "user", content: text }],
    } as unknown as Anthropic.Beta.MessageCreateParamsNonStreaming);
    if (msg.stop_reason === "refusal") return Response.json({ summary: extractive(text), engine: "extractive" });
    const summary = msg.content
      .flatMap((b) => (b.type === "text" ? [b.text] : []))
      .join("")
      .trim();
    return Response.json({ summary, engine: msg.model });
  } catch (err) {
    if (err instanceof Anthropic.APIError) {
      return Response.json({ summary: extractive(text), engine: "extractive", note: "Claude was unavailable" });
    }
    throw err;
  }
});
