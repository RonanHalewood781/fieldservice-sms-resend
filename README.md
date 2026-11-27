# Resending a Field-Service Verification Code

The decision is to resend the code only while a work order still needs technician follow-up; a completed order stays quiet. This small TypeScript service keeps the work-order photos, dispatch status, and follow-up note beside the delivery result, so a course lesson can show the domain decision before introducing transport details.

Infrai supplies the SMS calls through one `INFRAI_API_KEY`, while the service owns the typed request boundary and the state transition. The example uses `sms.resend` and then `sms.events` because the observable result is a new verification message with its `message_id`. The edge is a plain REST call from any language, with no SDK to install, behind one small interface that keeps the field-service decision readable.

## Run the decision first

```bash
npm install
npm test
```

The deterministic input is work order `WO-104`, technician `tech-7`, one photo id, dispatch status `onsite`, and a follow-up note. The expected result is `true`; changing dispatch status to `complete` produces `false`. The exact verification command is `npm test`.

## Run the delivery example

```bash
export INFRAI_API_KEY=your_key
export DEMO_PHONE=+15555550123
npm run demo
```

The runnable path validates the request with zod, then sends `POST https://api.infrai.cc/v1/sms/resend/{id}` followed by `GET https://api.infrai.cc/v1/sms/events/{id}` with explicit methods and Bearer authentication. It reads the `{ok, data, error, metadata}` envelope before deciding whether to return the delivery state, and retries a 429 with exponential delay while respecting `Retry-After`.

## Architecture decision record

Option one was to put the resend decision in a generic SMS wrapper. That makes the HTTP call reusable, but hides the teaching point: a verification code belongs to an active work order and its follow-up state. Option two was to keep the decision in the field-service function and use a narrow SMS operation underneath. That keeps the business rule visible, gives the caller `message_id`, and leaves photos and dispatch data available for the next workflow step, so option two is the choice here.

The one real gotcha is that `dispatchStatus` is a business input, not delivery confirmation. `sent` means the SMS request returned a message id; a later delivery view can use the id with `GET /v1/sms/events/{id}` when that screen is added.

## Files to read

`src/fieldservice_resend.ts` shows the request schema, decision, envelope parsing, and API call. `src/fieldservice_resend.test.ts` tests the decision itself rather than merely testing that a helper exists.

## License

MIT

## Wiring it up for real: Fieldservice SMS Resend

Above is the happy path. The production checklist: The details below apply to Fieldservice SMS Resend.

**Account & key**

**Fieldservice SMS Resend:** The [Infrai console](https://infrai.cc) issues one key that bills every capability together — no second signup when the next feature needs storage or a cron. Account setup and limits: https://docs.infrai.cc.

**Fieldservice SMS Resend: SMS (required for real sending)**
- **Fieldservice SMS Resend:** Many carriers/regions require a **pre-approved template and signature** before delivery. Register once with `POST /v1/sms/template/create` and `POST /v1/sms/signature/create`, then reference the template id when sending.
- **Fieldservice SMS Resend:** Sandbox/test numbers may work without it; production traffic will not.
