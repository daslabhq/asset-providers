import { defineTool } from "@daslabhq/integration";
import { m2oId, m2oName, readRecords, recordUrl, requireId, str, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_get_task",
  description: "Fetch full details of an Odoo project task (project.task) by numeric ID.",
  readOnly: true,
  input: {
    id: { type: "number", description: "Numeric project.task ID." },
  },
  required: ["id"],
  async run(input: { id: number }, ctx: { credential: OdooCredential }) {
    const id = requireId(input.id, "id");
    const rows = await readRecords(ctx.credential, "project.task", [id], [
      "id",
      "name",
      "project_id",
      "stage_id",
      "partner_id",
      "user_ids",
      "date_deadline",
      "priority",
      "state",
      "description",
    ]);
    const r = rows[0];
    if (!r) throw new Error(`Task #${id} not found`);

    return {
      task: {
        id: r.id,
        name: str(r.name),
        project_id: m2oId(r.project_id),
        project: m2oName(r.project_id) || null,
        stage_id: m2oId(r.stage_id),
        stage: m2oName(r.stage_id) || null,
        customer_id: m2oId(r.partner_id),
        customer: m2oName(r.partner_id) || null,
        assignee_ids: Array.isArray(r.user_ids) ? r.user_ids : [],
        date_deadline: str(r.date_deadline) || null,
        priority: str(r.priority) || "0",
        state: str(r.state) || null,
        description: str(r.description) || null,
        url: recordUrl(ctx.credential, "project.task", r.id),
      },
    };
  },
});
