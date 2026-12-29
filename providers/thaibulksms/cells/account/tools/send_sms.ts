import { defineTool } from "@daslabhq/integration";
import { estimateSmsCredits, normalizeRecipients, sendSms, type ThaiBulkSmsContext } from "../../../lib/client";

export default defineTool({
  name: "thaibulksms_send_sms",
  description:
    "Send an SMS via ThaiBulkSMS REST API v2 and spend account credit. Supports one phone number or up to 500 comma-separated numbers " +
    "(Thai 08x or E.164 +668x). Prefer force:'corporate' for transactional alerts (emits Delivery Report webhooks and refunds undelivered credits). " +
    "Always pauses for human approval before sending.",
  requiresApproval: true,
  input: {
    msisdn: {
      type: "string",
      description: "Recipient phone number(s), comma-separated (e.g. '0812345678' or '+66812345678,+66891234567', max 500).",
    },
    message: {
      type: "string",
      description: "SMS text body. Include <TRACKING-URL> if using tracking_url.",
    },
    sender: {
      type: "string",
      description: "Approved Sender Name (4–10 chars, case-sensitive; e.g. 'DEMO', 'SMS.', or registered brand). Defaults to account's default_sender.",
    },
    force: {
      type: "string",
      description: "Credit pool to use: 'corporate' (recommended for transactional/DR webhooks/refunds) or 'standard'.",
      enum: ["corporate", "standard"],
    },
    scheduled_delivery: {
      type: "string",
      description: "Optional future send time in Bangkok time: 'YYYY-MM-DD HH:mm'. Omit to send immediately.",
    },
    shorten_url: {
      type: "boolean",
      description: "Shorten URLs over 25 characters automatically to save SMS credits.",
    },
    tracking_url: {
      type: "string",
      description: "Optional destination URL for per-recipient click tracking (put <TRACKING-URL> in message).",
    },
    expire: {
      type: "string",
      description: "Optional retry expiry window as 'HH:mm' (e.g. '00:10').",
    },
  },
  required: ["msisdn", "message"],
  async run(
    input: {
      msisdn: string;
      message: string;
      sender?: string;
      force?: "corporate" | "standard";
      scheduled_delivery?: string;
      shorten_url?: boolean;
      tracking_url?: string;
      expire?: string;
    },
    ctx: ThaiBulkSmsContext,
  ) {
    const recipients = normalizeRecipients(input.msisdn);
    const estimate = estimateSmsCredits(input.message);
    const response = await sendSms(ctx, {
      recipients,
      message: input.message,
      sender: input.sender,
      force: input.force,
      scheduled_delivery: input.scheduled_delivery,
      shorten_url: input.shorten_url,
      tracking_url: input.tracking_url,
      expire: input.expire,
    });
    return {
      sent: true,
      recipient_count: recipients.length,
      encoding: estimate.encoding,
      ...response,
    };
  },
});
