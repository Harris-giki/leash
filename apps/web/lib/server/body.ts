import "server-only";
import type { PaymentPayload, PaymentRequirements } from "@leash/sdk";

export async function readFacilitatorBody(req: Request) {
  const body = (await req.json().catch(() => null)) as {
    paymentPayload?: PaymentPayload;
    paymentRequirements?: PaymentRequirements;
  } | null;
  if (!body?.paymentPayload || !body?.paymentRequirements) return null;
  return { payload: body.paymentPayload, requirements: body.paymentRequirements };
}

export const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "content-type, x-payment, payment-signature, x-leash-approval",
  "access-control-expose-headers": "x-payment-response",
};
