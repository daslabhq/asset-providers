import { defineTool } from "@daslabhq/integration";
import type { ThaiBulkSmsContext } from "../../../lib/client";

export default defineTool({
  name: "thaibulksms_webhook_info",
  description:
    "Return the Daslab webhook URL patterns and event streams for ThaiBulkSMS live Delivery Reports (Corporate SMS) " +
    "and 2-way Inbound SMS replies.",
  readOnly: true,
  input: {
    account_id: {
      type: "string",
      description: "Optional ThaiBulkSMS account asset id (ast_...) to fill into the webhook URLs.",
    },
    base_url: {
      type: "string",
      description: "Optional Daslab server origin (defaults to https://daslab.run).",
    },
  },
  async run(input: { account_id?: string; base_url?: string }, ctx: ThaiBulkSmsContext) {
    const base = (input.base_url || "https://daslab.run").replace(/\/+$/, "");
    const acct = input.account_id || "<account_asset_id>";
    const hasSecret = Boolean(ctx.credential.webhook_secret?.trim());
    const secretPlaceholder = hasSecret ? "<your_webhook_secret>" : "<set_webhook_secret_on_account>";
    return {
      webhook_secret_configured: hasSecret,
      delivery_report: {
        url: `${base}/webhooks/thaibulksms/delivery?account=${acct}&secret=${secretPlaceholder}`,
        methods: ["POST", "GET"],
        stream: `thaibulksms:sms.delivery`,
        scoped_stream: `thaibulksms:sms.delivery:${acct}`,
        where_to_set: "https://dashboard.thaibulksms.com/developer-settings/ (attach to your API Key; requires Corporate SMS credits)",
      },
      inbound_sms: {
        url: `${base}/webhooks/thaibulksms/inbound?account=${acct}&secret=${secretPlaceholder}`,
        methods: ["POST"],
        stream: `thaibulksms:sms.received`,
        scoped_stream: `thaibulksms:sms.received:${acct}`,
        where_to_set: "ThaiBulkSMS Console → Incoming SMS App webhook URL (requires Inbound SMS number/keyword add-on)",
      },
      line_lon: {
        url: `${base}/webhooks/thaibulksms/line?account=${acct}&secret=${secretPlaceholder}`,
        methods: ["POST"],
        stream: `thaibulksms:line.event`,
        scoped_stream: `thaibulksms:line.event:${acct}`,
        where_to_set: "ThaiBulkSMS Console → LINE LON webhook settings",
      },
    };
  },
});
