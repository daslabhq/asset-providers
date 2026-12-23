import { defineTool } from "@daslabhq/integration";
import { recordUrl, requireId, requireValues, writeRecords, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_update_ticket",
  description: "Update fields on an existing Odoo Helpdesk ticket (e.g. stage_id, user_id, team_id, priority, description).",
  requiresApproval: true,
  input: {
    id: { type: "number", description: "Numeric helpdesk.ticket ID." },
    values: { type: "object", description: "Fields to update on helpdesk.ticket." },
  },
  required: ["id", "values"],
  async run(
    input: { id: number; values: Record<string, unknown> },
    ctx: { credential: OdooCredential },
  ) {
    const id = requireId(input.id, "id");
    const values = requireValues(input.values, "values");
    const updated = await writeRecords(ctx.credential, "helpdesk.ticket", [id], values);
    return { updated, id, url: recordUrl(ctx.credential, "helpdesk.ticket", id) };
  },
});
