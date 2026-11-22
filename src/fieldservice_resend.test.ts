import assert from "node:assert/strict";
import { parseVerificationRequest, shouldResendCode } from "./fieldservice_resend.js";

const request = parseVerificationRequest({ workOrderId: "WO-104", technicianId: "tech-7", phone: "+15555550123", stuckMessageId: "msg-stuck-104", photoIds: ["photo-before"], dispatchStatus: "onsite", followUp: "Confirm the meter reading" });
assert.equal(shouldResendCode(request), true);
assert.equal(shouldResendCode({ ...request, dispatchStatus: "complete" }), false);
console.log("field-service resend decision: passed");
