import { defineTool } from "@daslabhq/integration";
import { normalizeRecipients, requestOtp, type ThaiBulkSmsContext } from "../../../lib/client";

export default defineTool({
  name: "thaibulksms_request_otp",
  description:
    "Send a one-time password (OTP) SMS using ThaiBulkSMS OTP Ready-to-Use (Corporate credits; refunded if undelivered). " +
    "Returns token and refno — pass token plus the recipient's PIN to thaibulksms_verify_otp. Always pauses for human approval.",
  requiresApproval: true,
  input: {
    msisdn: {
      type: "string",
      description: "Single recipient phone number (e.g. '0812345678' or '+66812345678').",
    },
  },
  required: ["msisdn"],
  async run(input: { msisdn: string }, ctx: ThaiBulkSmsContext) {
    const recipients = normalizeRecipients(input.msisdn);
    if (recipients.length !== 1) throw new Error("thaibulksms_request_otp accepts exactly one phone number.");
    const response = await requestOtp(ctx, recipients[0]!);
    return { requested: true, msisdn: recipients[0], ...response };
  },
});
