import { defineTool } from "@daslabhq/integration";
import { list, paging, PRODUCTS, withoutVerdict, type PeakContext } from "../../../lib/client";

export default defineTool({
  name: "peak_list_products",
  description: "List products in PEAK, with their codes. Prices, accounts and stock come from peak_get_product.",
  readOnly: true,
  input: {
    search_text: { type: "string", description: "Free-text search over the products." },
    page: { type: "number", description: "Page number (default 1)." },
    limit: { type: "number", description: "Products per page (default 20, max 100)." },
  },
  async run(input: { search_text?: string; page?: number; limit?: number }, ctx: PeakContext) {
    const { total, items } = await list(ctx, PRODUCTS, paging(input));
    return { total, count: items.length, products: items.map(withoutVerdict) };
  },
});
