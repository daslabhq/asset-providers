import { defineTool } from "@daslabhq/integration";
import { clampLimit, m2oId, m2oName, recordUrl, searchRead, str, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_list_tasks",
  description:
    "List Odoo project tasks (project.task). Filter by search text, project_id, stage_id, or partner_id. Requires the Project app.",
  readOnly: true,
  input: {
    search: { type: "string", description: "Matches task title or project name." },
    project_id: { type: "number", description: "Filter by project.project ID." },
    stage_id: { type: "number", description: "Filter by project.task.type stage ID." },
    partner_id: { type: "number", description: "Filter by customer res.partner ID." },
    limit: { type: "number", description: "Max tasks to return (default 25, max 200)." },
    offset: { type: "number", description: "Pagination offset." },
  },
  async run(
    input: { search?: string; project_id?: number; stage_id?: number; partner_id?: number; limit?: number; offset?: number },
    ctx: { credential: OdooCredential },
  ) {
    const domain: unknown[] = [["active", "=", true]];
    if (input.project_id) domain.push(["project_id", "=", Number(input.project_id)]);
    if (input.stage_id) domain.push(["stage_id", "=", Number(input.stage_id)]);
    if (input.partner_id) domain.push(["partner_id", "=", Number(input.partner_id)]);
    const q = String(input.search ?? "").trim();
    if (q) {
      domain.push("|", ["name", "ilike", q], ["project_id.name", "ilike", q]);
    }

    const rows = await searchRead(ctx.credential, "project.task", domain, {
      fields: ["id", "name", "project_id", "stage_id", "partner_id", "date_deadline", "priority", "state"],
      order: "priority desc, date_deadline asc, id desc",
      limit: clampLimit(input.limit, 25, 200),
      offset: input.offset ?? 0,
    });

    return {
      count: rows.length,
      tasks: rows.map((r: any) => ({
        id: r.id,
        name: str(r.name),
        project_id: m2oId(r.project_id),
        project: m2oName(r.project_id) || null,
        stage_id: m2oId(r.stage_id),
        stage: m2oName(r.stage_id) || null,
        customer: m2oName(r.partner_id) || null,
        date_deadline: str(r.date_deadline) || null,
        priority: str(r.priority) || "0",
        state: str(r.state) || null,
        url: recordUrl(ctx.credential, "project.task", r.id),
      })),
    };
  },
});
