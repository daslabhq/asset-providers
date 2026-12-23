import { defineTool } from "@daslabhq/integration";
import { createRecord, recordUrl, requireText, requireValues, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_create_record",
  description:
    "Create a record on any Odoo model (for apps without a dedicated tool, or custom Studio models). Call odoo_describe_model first to verify required fields and types.",
  requiresApproval: true,
  input: {
    model: { type: "string", description: "Technical model name, e.g. 'purchase.order' or 'helpdesk.ticket'." },
    values: { type: "object", description: "Field values dictionary passed to ORM create()." },
  },
  required: ["model", "values"],
  async run(
    input: { model: string; values: Record<string, unknown> },
    ctx: { credential: OdooCredential },
  ) {
    const model = requireText(input.model, "model");
    const values = requireValues(input.values, "values");
    const id = await createRecord(ctx.credential, model, values);
    return { created: true, model, id, url: recordUrl(ctx.credential, model, id) };
  },
});
