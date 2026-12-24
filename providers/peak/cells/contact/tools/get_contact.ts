import { defineTool } from "@daslabhq/integration";
import { CONTACTS, get, withoutVerdict, type PeakContext } from "../../../lib/client";

export default defineTool({
  name: "peak_get_contact",
  description: "Get one PEAK contact in full by contact code or id.",
  readOnly: true,
  input: {
    id: { type: "string", description: "The PEAK contact id (UUID)." },
    code: { type: "string", description: "The contact code, e.g. C02974." },
  },
  async run(input: { id?: string; code?: string }, ctx: PeakContext) {
    return { contact: withoutVerdict(await get(ctx, CONTACTS, input)) };
  },
});
