import { defineTool } from "@daslabhq/integration";
import { field, request, withoutVerdict, type PeakContext } from "../../../lib/client";

export default defineTool({
  name: "peak_list_account_codes",
  description: "List the chart of accounts (codes with Thai and English names) used for journal entries and for document lines without a product.",
  readOnly: true,
  input: {},
  async run(_input, ctx: PeakContext) {
    const codes = field(await request(ctx, "/DailyJournals/accountcode"), "PeakAccountCode")?.accountCode ?? [];
    return { count: codes.length, accountCodes: codes.map(withoutVerdict) };
  },
});
