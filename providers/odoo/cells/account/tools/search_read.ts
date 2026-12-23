import { defineTool } from "@daslabhq/integration";
import { clampLimit, requireText, searchRead, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_search_read",
  description:
    "Generic read query against ANY Odoo model (e.g. purchase.order, mrp.production, stock.picking, helpdesk.ticket, hr.employee, or custom x_* models). Pass an Odoo Polish-notation domain and an explicit fields array.",
  readOnly: true,
  input: {
    model: { type: "string", description: "Technical model name, e.g. 'purchase.order' or 'stock.picking'." },
    domain: {
      type: "array",
      description: "Odoo search domain, e.g. [[\"state\", \"=\", \"purchase\"]]. Omit or [] for all records.",
      items: {},
    },
    fields: {
      type: "array",
      description: "Field names to return (recommended — fetching all fields on large models is slow).",
      items: { type: "string" },
    },
    order: { type: "string", description: "SQL-style sort expression, e.g. 'date_order desc, id desc'." },
    limit: { type: "number", description: "Max records to return (default 25, max 200)." },
    offset: { type: "number", description: "Pagination offset (default 0)." },
  },
  required: ["model"],
  async run(
    input: {
      model: string;
      domain?: unknown[];
      fields?: string[];
      order?: string;
      limit?: number;
      offset?: number;
    },
    ctx: { credential: OdooCredential },
  ) {
    const model = requireText(input.model, "model");
    const records = await searchRead(ctx.credential, model, input.domain ?? [], {
      fields: input.fields,
      order: input.order,
      limit: clampLimit(input.limit, 25, 200),
      offset: input.offset ?? 0,
    });
    return { model, count: records.length, records };
  },
});
