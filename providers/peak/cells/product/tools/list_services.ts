import { defineTool } from "@daslabhq/integration";
import { list, paging, SERVICES, withoutVerdict, type PeakContext } from "../../../lib/client";

export default defineTool({
  name: "peak_list_services",
  description: "List services (items without stock) in PEAK, with their codes.",
  readOnly: true,
  input: {
    search_text: { type: "string", description: "Free-text search over the services." },
    page: { type: "number", description: "Page number (default 1)." },
    limit: { type: "number", description: "Services per page (default 20, max 100)." },
  },
  async run(input: { search_text?: string; page?: number; limit?: number }, ctx: PeakContext) {
    const { total, items } = await list(ctx, SERVICES, paging(input));
    return { total, count: items.length, services: items.map(withoutVerdict) };
  },
});
