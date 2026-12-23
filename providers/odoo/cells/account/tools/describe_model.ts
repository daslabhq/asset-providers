import { defineTool } from "@daslabhq/integration";
import { fieldsGet, requireText, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_describe_model",
  description:
    "Inspect the schema (fields, types, required flags, relations, selection options) of any Odoo model via fields_get. Use before writing custom fields or querying unfamiliar apps.",
  readOnly: true,
  input: {
    model: { type: "string", description: "Technical model name, e.g. 'sale.order', 'res.partner', 'stock.picking', 'x_warranty'." },
    search: { type: "string", description: "Optional filter matching field name or label." },
    required_only: { type: "boolean", description: "If true, return only required fields." },
    writable_only: { type: "boolean", description: "If true, omit readonly fields." },
  },
  required: ["model"],
  async run(
    input: { model: string; search?: string; required_only?: boolean; writable_only?: boolean },
    ctx: { credential: OdooCredential },
  ) {
    const model = requireText(input.model, "model");
    const raw = await fieldsGet(ctx.credential, model);
    const needle = String(input.search ?? "").trim().toLowerCase();

    const fields = Object.entries(raw)
      .filter(([name, meta]: [string, any]) => {
        if (input.required_only && !meta.required) return false;
        if (input.writable_only && meta.readonly) return false;
        if (needle && !name.toLowerCase().includes(needle) && !String(meta.string ?? "").toLowerCase().includes(needle)) {
          return false;
        }
        return true;
      })
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, meta]: [string, any]) => ({
        name,
        label: meta.string,
        type: meta.type,
        required: Boolean(meta.required),
        readonly: Boolean(meta.readonly),
        ...(meta.relation ? { relation: meta.relation } : {}),
        ...(Array.isArray(meta.selection) ? { selection: meta.selection } : {}),
        ...(meta.help ? { help: String(meta.help).slice(0, 200) } : {}),
      }));

    return { model, total_fields: Object.keys(raw).length, returned: fields.length, fields };
  },
});
