import { defineTool } from "@daslabhq/integration";
import { recordUrl, requireId, requireValues, writeRecords, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_update_opportunity",
  description: "Update fields on an existing CRM lead or opportunity (e.g. stage_id, expected_revenue, probability, date_deadline, user_id).",
  requiresApproval: true,
  input: {
    id: { type: "number", description: "Numeric crm.lead ID." },
    values: { type: "object", description: "Fields to update on crm.lead." },
  },
  required: ["id", "values"],
  async run(
    input: { id: number; values: Record<string, unknown> },
    ctx: { credential: OdooCredential },
  ) {
    const id = requireId(input.id, "id");
    const values = requireValues(input.values, "values");
    const updated = await writeRecords(ctx.credential, "crm.lead", [id], values);
    return { updated, id, url: recordUrl(ctx.credential, "crm.lead", id) };
  },
});
