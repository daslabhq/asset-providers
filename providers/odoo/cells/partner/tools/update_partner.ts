import { defineTool } from "@daslabhq/integration";
import { recordUrl, requireId, requireValues, writeRecords, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_update_partner",
  description: "Update fields on an existing Odoo contact or company (res.partner).",
  requiresApproval: true,
  input: {
    id: { type: "number", description: "Numeric res.partner ID." },
    values: {
      type: "object",
      description: "Fields to update, e.g. { email, phone, street, city, vat, ref, comment }.",
    },
  },
  required: ["id", "values"],
  async run(
    input: { id: number; values: Record<string, unknown> },
    ctx: { credential: OdooCredential },
  ) {
    const id = requireId(input.id, "id");
    const values = requireValues(input.values, "values");
    const updated = await writeRecords(ctx.credential, "res.partner", [id], values);
    return { updated, id, url: recordUrl(ctx.credential, "res.partner", id) };
  },
});
