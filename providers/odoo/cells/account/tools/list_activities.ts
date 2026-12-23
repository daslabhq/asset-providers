import { defineTool } from "@daslabhq/integration";
import { clampLimit, m2oId, m2oName, searchRead, str, stripHtml, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_list_activities",
  description:
    "List scheduled and overdue follow-up activities (mail.activity) across Odoo or for a specific model/record/user — calls, site visits, approvals, and to-dos.",
  readOnly: true,
  input: {
    model: { type: "string", description: "Optional technical model name filter, e.g. 'crm.lead', 'project.task', 'sale.order'." },
    record_id: { type: "number", description: "Optional numeric record ID (pair with model)." },
    user_id: { type: "number", description: "Optional assigned res.users ID." },
    overdue_only: { type: "boolean", description: "If true, return only overdue activities (deadline before today)." },
    limit: { type: "number", description: "Max activities to return (default 30, max 200)." },
  },
  async run(
    input: { model?: string; record_id?: number; user_id?: number; overdue_only?: boolean; limit?: number },
    ctx: { credential: OdooCredential },
  ) {
    const domain: unknown[] = [];
    if (input.model) domain.push(["res_model", "=", input.model.trim()]);
    if (input.record_id) domain.push(["res_id", "=", Number(input.record_id)]);
    if (input.user_id) domain.push(["user_id", "=", Number(input.user_id)]);
    if (input.overdue_only) {
      const today = new Date().toISOString().slice(0, 10);
      domain.push(["date_deadline", "<", today]);
    }

    const rows = await searchRead(ctx.credential, "mail.activity", domain, {
      fields: ["id", "res_model", "res_id", "res_name", "activity_type_id", "summary", "note", "date_deadline", "user_id", "state"],
      order: "date_deadline asc, id asc",
      limit: clampLimit(input.limit, 30, 200),
    });

    return {
      count: rows.length,
      activities: rows.map((r: any) => ({
        id: r.id,
        model: str(r.res_model),
        record_id: r.res_id,
        record_name: str(r.res_name) || null,
        type: m2oName(r.activity_type_id) || null,
        summary: str(r.summary) || null,
        note: stripHtml(r.note) || null,
        deadline: str(r.date_deadline) || null,
        assignee_id: m2oId(r.user_id),
        assignee: m2oName(r.user_id) || null,
        state: str(r.state) || null,
      })),
    };
  },
});
