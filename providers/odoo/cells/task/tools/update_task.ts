import { defineTool } from "@daslabhq/integration";
import { recordUrl, requireId, requireValues, writeRecords, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_update_task",
  description: "Update fields on an existing Odoo project task (e.g. stage_id, date_deadline, priority, description, state).",
  requiresApproval: true,
  input: {
    id: { type: "number", description: "Numeric project.task ID." },
    values: { type: "object", description: "Fields to update on project.task." },
  },
  required: ["id", "values"],
  async run(
    input: { id: number; values: Record<string, unknown> },
    ctx: { credential: OdooCredential },
  ) {
    const id = requireId(input.id, "id");
    const values = requireValues(input.values, "values");
    const updated = await writeRecords(ctx.credential, "project.task", [id], values);
    return { updated, id, url: recordUrl(ctx.credential, "project.task", id) };
  },
});
