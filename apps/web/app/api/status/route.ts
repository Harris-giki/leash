import { config, isDeployed } from "@/lib/config";
import { hasRelayer } from "@/lib/server/leash";

export const dynamic = "force-dynamic";

/** Which optional features this deployment has turned on. No secrets. */
export function GET() {
  return Response.json({
    deployed: isDeployed,
    vault: config.vault,
    token: config.token,
    facilitator: hasRelayer(),
    llmAgent: Boolean(process.env.ANTHROPIC_API_KEY) && process.env.LEASH_LLM_AGENT !== "off",
    demoOwner: Boolean(process.env.DEMO_OWNER_PRIVATE_KEY),
  });
}
