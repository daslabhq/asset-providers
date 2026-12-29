import { defineTool } from "@daslabhq/integration";
import { fetchCredits, type ThaiBulkSmsContext } from "../../../lib/client";

export default defineTool({
  name: "thaibulksms_get_credit",
  description: "Read remaining Standard and Corporate SMS credit balances for this ThaiBulkSMS account.",
  readOnly: true,
  input: {},
  async run(_input, ctx: ThaiBulkSmsContext) {
    const { standard, corporate, raw } = await fetchCredits(ctx);
    return {
      standard,
      corporate,
      total: (standard ?? 0) + (corporate ?? 0),
      unit: "credits",
      raw,
    };
  },
});
