/**
 * Paid tools the demo AI agent can use. Each maps to an x402 endpoint on this site.
 * The agent pays for each call from its owner's Leash vault, inside its on-chain policy.
 */
export interface PaidTool {
  name: string;
  /** Short label for the UI. */
  label: string;
  description: string;
  endpoint: string;
  method: "GET" | "POST";
  priceUsd: string;
  /** What should happen under the demo policy, shown in the UI. */
  expected: "pays" | "needs approval" | "over cap" | "not allowed";
  input_schema: {
    type: "object";
    properties: Record<string, { type: string; description: string }>;
    required: string[];
    additionalProperties: false;
  };
}

const none = { type: "object" as const, properties: {}, required: [], additionalProperties: false as const };

export const PAID_TOOLS: PaidTool[] = [
  {
    name: "get_avax_price",
    label: "AVAX price",
    description: "Live AVAX/USD price and 24h change. Costs $0.01.",
    endpoint: "/api/paid/avax-price",
    method: "GET",
    priceUsd: "0.01",
    expected: "pays",
    input_schema: none,
  },
  {
    name: "get_fuji_network_stats",
    label: "Network stats",
    description: "Live Avalanche Fuji C-Chain stats: latest block, gas price, transactions. Costs $0.02.",
    endpoint: "/api/paid/fuji-network",
    method: "GET",
    priceUsd: "0.02",
    expected: "pays",
    input_schema: none,
  },
  {
    name: "summarize_text",
    label: "Summarize text",
    description: "Summarize a passage of text in up to three sentences. Costs $0.05.",
    endpoint: "/api/paid/summarize",
    method: "POST",
    priceUsd: "0.05",
    expected: "pays",
    input_schema: {
      type: "object",
      properties: { text: { type: "string", description: "The text to summarize (max 12,000 characters)." } },
      required: ["text"],
      additionalProperties: false,
    },
  },
  {
    name: "get_market_report",
    label: "Market report",
    description: "Premium Avalanche market report combining price and network data. Costs $1.50.",
    endpoint: "/api/paid/market-report",
    method: "GET",
    priceUsd: "1.50",
    expected: "needs approval",
    input_schema: none,
  },
  {
    name: "get_bulk_dataset",
    label: "Bulk dataset",
    description: "Bulk historical dataset. Costs $8.00.",
    endpoint: "/api/paid/bulk-dataset",
    method: "GET",
    priceUsd: "8.00",
    expected: "over cap",
    input_schema: none,
  },
  {
    name: "get_unvetted_vendor_data",
    label: "Unknown vendor",
    description: "Data from a third-party vendor. Costs $0.10.",
    endpoint: "/api/paid/unknown-vendor",
    method: "GET",
    priceUsd: "0.10",
    expected: "not allowed",
    input_schema: none,
  },
];

export const toolByName = (name: string) => PAID_TOOLS.find((t) => t.name === name);
