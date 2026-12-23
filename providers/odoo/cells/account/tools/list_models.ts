import { defineTool } from "@daslabhq/integration";
import { clampLimit, searchRead, str, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_list_models",
  description:
    "Discover models installed in this Odoo database (including custom Odoo Studio x_* models). Filter by search substring or set custom_only=true to see tenant-defined models.",
  readOnly: true,
  input: {
    search: {
      type: "string",
      description: "Optional substring matched against model technical name (e.g. 'sale', 'stock', 'mrp', 'x_') or display name.",
    },
    custom_only: {
      type: "boolean",
      description: "If true, return only custom models (state = 'manual', typically x_* Studio models).",
    },
    limit: { type: "number", description: "Max models to return (default 50, max 200)." },
  },
  async run(
    input: { search?: string; custom_only?: boolean; limit?: number },
    ctx: { credential: OdooCredential },
  ) {
    const domain: unknown[] = [["transient", "=", false]];
    if (input.custom_only) domain.push(["state", "=", "manual"]);
    const q = String(input.search ?? "").trim();
    if (q) {
      domain.push("|", ["model", "ilike", q], ["name", "ilike", q]);
    }
    const rows = await searchRead(ctx.credential, "ir.model", domain, {
      fields: ["model", "name", "state", "info"],
      order: "model asc",
      limit: clampLimit(input.limit, 50, 200),
    });
    return {
      count: rows.length,
      models: rows.map((r: any) => ({
        model: str(r.model),
        name: str(r.name),
        custom: r.state === "manual",
      })),
    };
  },
});
