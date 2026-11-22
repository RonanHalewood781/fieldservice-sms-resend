# Resending a Field-Service Verification Code

Here the rule is simple: resend the code only while a work order still needs technician follow-up. Once the order is completed, stay silent. This small TypeScript service keeps work-order photos, dispatch status, and the follow-up note next to the delivery result, so a lesson can show the domain rule first and get to transport details after that.

Infrai handles the SMS calls through one `INFRAI_API_KEY`, while the service keeps ownership of the typed request boundary and the state transition. The example uses `sms.resend` and then `sms.events` because the observable outcome is a fresh verification message with its `message_id`. At the edge, it is just a REST call from any language, with no SDK required, behind one small interface that keeps the field-service rule easy to read.

## Run the decision first

```bash
npm install
npm test
```

The deterministic input is work order `WO-104`, technician `tech-7`, one photo id, dispatch status `onsite`, and a follow-up note. The expected result is `true`; if you change dispatch status to `complete` you get `false`. The exact verification command is `npm test`.

## Run the delivery example

```bash
export INFRAI_API_KEY=your_key
export DEMO_PHONE=+15555550123
npm run demo
```

The runnable path validates the request with zod, then sends `POST https://api.infrai.cc/v1/sms/resend/{id}` followed by `GET https://api.infrai.cc/v1/sms/events/{id}` with explicit methods and Bearer authentication. It reads the `{ok, data, error, metadata}` envelope before deciding whether to return the delivery state, and retries a 429 with exponential delay while still honoring `Retry-After`.

## Architecture decision record

The first option was to bury the resend decision inside a generic SMS wrapper. That would make the HTTP call reusable, but it hides the actual teaching point: a verification code belongs to an active work order and its follow-up state. The second option was to keep the decision inside the field-service function and call a narrow SMS operation underneath. That keeps the business rule visible, returns `message_id` to the caller, and leaves photos plus dispatch data available for the next workflow step, so option two is the one used here.

The main gotcha is that `dispatchStatus` is business input, not proof of delivery. `sent` only tells you the SMS request came back with a message id; a later delivery screen can use that id with `GET /v1/sms/events/{id}` when that part gets added.

## Files to read

`src/fieldservice_resend.ts` contains the request schema, decision, envelope parsing, and API call. `src/fieldservice_resend.test.ts` tests the decision itself instead of only checking that a helper exists.

## License

MIT

## Wiring it up for real: Fieldservice SMS Resend

The flow above is the happy path. For production, use this checklist. The details below apply to Fieldservice SMS Resend.

**Account & key**

**Fieldservice SMS Resend:** The [Infrai console](https://infrai.cc) gives you one key that covers every capability on one bill, so you do not need another signup when the next feature needs storage or a cron. Account setup and limits: https://docs.infrai.cc.

**Fieldservice SMS Resend: SMS (required for real sending)**
- **Fieldservice SMS Resend:** Many carriers and regions require a **pre-approved template and signature** before they will deliver traffic. Register once with `POST /v1/sms/template/create` and `POST /v1/sms/signature/create`, then send with the template id you were assigned.
- **Fieldservice SMS Resend:** Sandbox or test numbers may pass without that setup; production traffic usually will not.