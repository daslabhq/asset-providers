import { defineTool } from "@daslabhq/integration";
import { CONTACTS, list, paging, withoutVerdict, type PeakContext } from "../../../lib/client";

export default defineTool({
  name: "peak_list_contacts",
  description: "List or search contacts (customers and suppliers) in PEAK.",
  readOnly: true,
  input: {
    status: { type: "number", description: "0 all (default), 1 archived, 2 those in one group (with group_id)." },
    group_id: { type: "string", description: "The contact group, with status 2." },
    search_text: { type: "string", description: "Free-text search over the contacts." },
    page: { type: "number", description: "Page number (default 1)." },
    limit: { type: "number", description: "Contacts per page (default 20, max 100)." },
  },
  async run(
    input: { status?: number; group_id?: string; search_text?: string; page?: number; limit?: number },
    ctx: PeakContext,
  ) {
    const { total, items } = await list(ctx, CONTACTS, { status: input.status, groupId: input.group_id, ...paging(input) });
    return { total, count: items.length, contacts: items.map(withoutVerdict) };
  },
});
