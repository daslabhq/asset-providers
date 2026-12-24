import { defineTool } from "@daslabhq/integration";
import { get, PRODUCTS, withoutVerdict, type PeakContext } from "../../../lib/client";

export default defineTool({
  name: "peak_get_product",
  description: "Get one PEAK product by code or id: selling and buying price, VAT type, accounts and remaining stock.",
  readOnly: true,
  input: {
    id: { type: "string", description: "The PEAK product id (UUID)." },
    code: { type: "string", description: "The product code, e.g. P00012." },
  },
  async run(input: { id?: string; code?: string }, ctx: PeakContext) {
    return { product: withoutVerdict(await get(ctx, PRODUCTS, input)) };
  },
});
