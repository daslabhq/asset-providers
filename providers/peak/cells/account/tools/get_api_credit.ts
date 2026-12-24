import { defineTool } from "@daslabhq/integration";
import { request, type PeakContext } from "../../../lib/client";

export default defineTool({
  name: "peak_get_api_credit",
  description: "Get the remaining PEAK API credit balance for this business, and when the period ends.",
  readOnly: true,
  input: {},
  async run(_input, ctx: PeakContext) {
    const { month, year, endOfMonthDate, apiCredit, importCredit } = await request(ctx, "/User/creditbalance");
    return { period: { month, year, endOfMonthDate }, apiCredit, importCredit };
  },
});
