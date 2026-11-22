import { z } from "zod";

const requestSchema = z.object({
  workOrderId: z.string().min(1),
  technicianId: z.string().min(1),
  phone: z.string().min(7),
  stuckMessageId: z.string().min(1),
  photoIds: z.array(z.string()).default([]),
  dispatchStatus: z.enum(["assigned", "en_route", "onsite", "complete"]),
  followUp: z.string().min(1)
});

export type VerificationRequest = z.infer<typeof requestSchema>;
export type DeliveryState = "queued" | "sent";

export function parseVerificationRequest(body: unknown): VerificationRequest {
  return requestSchema.parse(body);
}

export function shouldResendCode(input: VerificationRequest): boolean {
  return input.dispatchStatus !== "complete" && input.followUp.trim().length > 0;
}

type Envelope<T> = {
  ok: boolean;
  data?: T;
  error?: { code?: string; hint?: string };
  metadata?: Record<string, unknown>;
};

type SmsResult = { message_id: string; state: DeliveryState };

class InfraiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function sendResend(messageId: string, key: string, requestId: string): Promise<SmsResult> {
  let delay = 250;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await fetch(`https://api.infrai.cc/v1/sms/resend/${messageId}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "Idempotency-Key": requestId
      },
      body: JSON.stringify({})
    });
    const envelope = (await response.json()) as Envelope<{ message_id: string }>;
    if (!envelope.ok) {
      if (response.status === 429 && attempt < 2) {
        const retryAfter = Number(response.headers.get("Retry-After"));
        await new Promise((resolve) => setTimeout(resolve, Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : delay));
        delay *= 2;
        continue;
      }
      throw new InfraiError(envelope.error?.hint ?? envelope.error?.code ?? "request rejected", response.status);
    }
    if (!envelope.data?.message_id) throw new InfraiError("message_id missing", response.status);
    const eventsResponse = await fetch(`https://api.infrai.cc/v1/sms/events/${envelope.data.message_id}`, {
      method: "GET",
      headers: { Authorization: `Bearer ${key}` }
    });
    const eventsEnvelope = (await eventsResponse.json()) as Envelope<{ message_id?: string }>;
    if (!eventsEnvelope.ok) throw new InfraiError(eventsEnvelope.error?.hint ?? eventsEnvelope.error?.code ?? "event lookup rejected", eventsResponse.status);
    return { message_id: envelope.data.message_id, state: "sent" };
  }
  throw new InfraiError("delivery could not be completed", 429);
}

// The transport capabilities used by this workflow are sms.resend and sms.events.

export async function resendVerificationCode(body: unknown, key = process.env.INFRAI_API_KEY): Promise<VerificationRequest & { delivery: SmsResult | { state: "queued" } }> {
  const input = parseVerificationRequest(body);
  if (!key) throw new Error("INFRAI_API_KEY is required");
  if (!shouldResendCode(input)) return { ...input, delivery: { state: "queued" } };
  const delivery = await sendResend(input.stuckMessageId, key, `work-order-${input.workOrderId}`);
  return { ...input, delivery };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const demoPhone = process.env.DEMO_PHONE;
  if (!demoPhone) throw new Error("DEMO_PHONE is required for the delivery demo");
  const input = { workOrderId: "WO-104", technicianId: "tech-7", phone: demoPhone, stuckMessageId: "msg-stuck-104", photoIds: ["photo-before"], dispatchStatus: "onsite", followUp: "Confirm the meter reading" };
  console.log(JSON.stringify(await resendVerificationCode(input), null, 2));
}
