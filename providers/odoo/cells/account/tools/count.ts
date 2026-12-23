import { defineTool } from "@daslabhq/integration";
import { requireText, searchCount, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_count",
  description:
    "Count records matching a domain on any Odoo model without fetching full rows. Fast and cheap for KPIs, backlog checks, and pagination.",
  readOnly: true,
  input: {
    model: { type: "string", description: "Technical model name, e.g. 'sale.order' or 'account.move'." },
    domain: {
      type: "array",
      description: "Odoo search domain, e.g. [[\"state\", \"=\", \"posted\"], [\"payment_state\", \"!=\", \"paid\"]].",
      items: {},
    },
  },
  required: ["model"],
  async run(input: { model: string; domain?: unknown[] }, ctx: { credential: OdooCredential }) {
    const model = requireText(input.model, "model");
    const count = await searchCount(ctx.credential, model, input.domain ?? []);
    return { model, count };
  },
});
