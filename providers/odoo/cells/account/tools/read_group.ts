import { defineTool } from "@daslabhq/integration";
import { clampLimit, readGroup, requireText, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_read_group",
  description:
    "Server-side GROUP BY aggregation on any Odoo model (sum, count, avg, min, max) — e.g. CRM pipeline revenue by stage_id, sales by salesperson, installs by stage, or stock by warehouse in one fast call. Works across Odoo 14–20+ (formatted_read_group with read_group fallback).",
  readOnly: true,
  input: {
    model: { type: "string", description: "Technical model name, e.g. 'crm.lead', 'sale.order', 'project.task', 'stock.quant'." },
    domain: { type: "array", description: "Optional Odoo filter domain.", items: {} },
    groupby: {
      type: "array",
      description: "Fields to group by, e.g. [\"stage_id\"] or [\"date_order:month\", \"state\"].",
      items: { type: "string" },
    },
    aggregates: {
      type: "array",
      description: "Aggregate specs, e.g. [\"__count\", \"expected_revenue:sum\"] or [\"__count\", \"amount_total:sum\"]. Defaults to [\"__count\"].",
      items: { type: "string" },
    },
    order: { type: "string", description: "Optional sort expression, e.g. 'expected_revenue:sum desc'." },
    limit: { type: "number", description: "Max groups to return (default 50, max 200)." },
  },
  required: ["model", "groupby"],
  async run(
    input: {
      model: string;
      domain?: unknown[];
      groupby: string[];
      aggregates?: string[];
      order?: string;
      limit?: number;
    },
    ctx: { credential: OdooCredential },
  ) {
    const model = requireText(input.model, "model");
    if (!Array.isArray(input.groupby) || input.groupby.length === 0) {
      throw new Error("groupby must be a non-empty array of field names");
    }
    const groups = await readGroup(
      ctx.credential,
      model,
      input.domain ?? [],
      input.groupby,
      input.aggregates?.length ? input.aggregates : ["__count"],
      { limit: clampLimit(input.limit, 50, 200), order: input.order },
    );
    return { model, count: groups.length, groups };
  },
});
