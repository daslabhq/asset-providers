import { defineTool } from "@daslabhq/integration";
import { clampLimit, m2oId, m2oName, recordUrl, searchRead, str, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_list_tickets",
  description:
    "List customer support tickets (helpdesk.ticket) in Odoo Helpdesk. Filter by search query, team_id, stage_id, partner_id, or priority (0–3). Requires the Helpdesk app.",
  readOnly: true,
  input: {
    search: { type: "string", description: "Matches ticket subject, customer name, or team name." },
    team_id: { type: "number", description: "Filter by helpdesk.team ID." },
    stage_id: { type: "number", description: "Filter by helpdesk.stage ID." },
    partner_id: { type: "number", description: "Filter by customer res.partner ID." },
    priority: { type: "string", description: "Priority level: '0' (Low) through '3' (Urgent).", enum: ["0", "1", "2", "3"] },
    limit: { type: "number", description: "Max tickets to return (default 25, max 200)." },
    offset: { type: "number", description: "Pagination offset." },
  },
  async run(
    input: { search?: string; team_id?: number; stage_id?: number; partner_id?: number; priority?: string; limit?: number; offset?: number },
    ctx: { credential: OdooCredential },
  ) {
    const domain: unknown[] = [];
    if (input.team_id) domain.push(["team_id", "=", Number(input.team_id)]);
    if (input.stage_id) domain.push(["stage_id", "=", Number(input.stage_id)]);
    if (input.partner_id) domain.push(["partner_id", "=", Number(input.partner_id)]);
    if (input.priority) domain.push(["priority", "=", input.priority]);
    const q = String(input.search ?? "").trim();
    if (q) {
      domain.push("|", "|", ["name", "ilike", q], ["partner_id.name", "ilike", q], ["team_id.name", "ilike", q]);
    }

    const rows = await searchRead(ctx.credential, "helpdesk.ticket", domain, {
      fields: ["id", "name", "partner_id", "team_id", "stage_id", "user_id", "priority", "create_date"],
      order: "priority desc, id desc",
      limit: clampLimit(input.limit, 25, 200),
      offset: input.offset ?? 0,
    });

    return {
      count: rows.length,
      tickets: rows.map((r: any) => ({
        id: r.id,
        name: str(r.name),
        customer_id: m2oId(r.partner_id),
        customer: m2oName(r.partner_id) || null,
        team_id: m2oId(r.team_id),
        team: m2oName(r.team_id) || null,
        stage_id: m2oId(r.stage_id),
        stage: m2oName(r.stage_id) || null,
        assignee: m2oName(r.user_id) || null,
        priority: str(r.priority) || "0",
        created_at: str(r.create_date) || null,
        url: recordUrl(ctx.credential, "helpdesk.ticket", r.id),
      })),
    };
  },
});
