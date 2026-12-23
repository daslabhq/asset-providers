import { defineTool } from "@daslabhq/integration";
import { recordUrl, requireId, requireText, requireValues, writeRecords, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_update_record",
  description:
    "Update field values on an existing record in any Odoo model via ORM write().",
  requiresApproval: true,
  input: {
    model: { type: "string", description: "Technical model name, e.g. 'sale.order' or 'project.task'." },
    id: { type: "number", description: "Numeric record ID to update." },
    values: { type: "object", description: "Dictionary of field values to write." },
  },
  required: ["model", "id", "values"],
  async run(
    input: { model: string; id: number; values: Record<string, unknown> },
    ctx: { credential: OdooCredential },
  ) {
    const model = requireText(input.model, "model");
    const id = requireId(input.id, "id");
    const values = requireValues(input.values, "values");
    const updated = await writeRecords(ctx.credential, model, [id], values);
    return { updated, model, id, url: recordUrl(ctx.credential, model, id) };
  },
});
