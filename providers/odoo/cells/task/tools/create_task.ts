import { defineTool } from "@daslabhq/integration";
import { createRecord, recordUrl, requireText, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_create_task",
  description: "Create a new task in an Odoo project (project.task).",
  requiresApproval: true,
  input: {
    name: { type: "string", description: "Task title." },
    project_id: { type: "number", description: "Optional project.project ID." },
    partner_id: { type: "number", description: "Optional customer res.partner ID." },
    stage_id: { type: "number", description: "Optional project.task.type stage ID." },
    date_deadline: { type: "string", description: "Optional deadline (YYYY-MM-DD or YYYY-MM-DD HH:MM:SS)." },
    priority: { type: "string", description: "Priority: '0' (Normal) or '1' (Starred/High).", enum: ["0", "1"] },
    description: { type: "string", description: "Task description (plain text or simple HTML)." },
  },
  required: ["name"],
  async run(input: Record<string, any>, ctx: { credential: OdooCredential }) {
    const values: Record<string, unknown> = {
      name: requireText(input.name, "name"),
    };
    for (const key of ["project_id", "partner_id", "stage_id", "date_deadline", "priority", "description"]) {
      if (input[key] !== undefined) values[key] = input[key];
    }
    const id = await createRecord(ctx.credential, "project.task", values);
    return { created: true, id, url: recordUrl(ctx.credential, "project.task", id) };
  },
});
