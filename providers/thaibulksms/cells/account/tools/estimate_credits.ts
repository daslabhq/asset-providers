import { defineTool } from "@daslabhq/integration";
import { estimateSmsCredits } from "../../../lib/client";

export default defineTool({
  name: "thaibulksms_estimate_credits",
  description:
    "Estimate SMS credit usage before sending. English GSM-7 is 160 chars/credit (153/part after); " +
    "any Thai character, emoji, or smart quote switches to UCS-2 Unicode at 70 chars/credit (67/part after).",
  readOnly: true,
  input: {
    message: { type: "string", description: "SMS message text to measure." },
    recipient_count: { type: "number", description: "Optional number of recipients (defaults to 1)." },
  },
  required: ["message"],
  async run(input: { message: string; recipient_count?: number }) {
    const count = Math.max(1, Math.floor(Number(input.recipient_count ?? 1) || 1));
    const estimate = estimateSmsCredits(input.message);
    return {
      ...estimate,
      recipient_count: count,
      total_credits: estimate.credits_per_recipient * count,
    };
  },
});
