import { defineTool } from "@daslabhq/integration";
import { m2oId, m2oName, readRecords, recordUrl, requireId, str, stripHtml, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_get_ticket",
  description: "Fetch full details of an Odoo Helpdesk support ticket (helpdesk.ticket) by numeric ID.",
  readOnly: true,
  input: {
    id: { type: "number", description: "Numeric helpdesk.ticket ID." },
  },
  required: ["id"],
  async run(input: { id: number }, ctx: { credential: OdooCredential }) {
    const id = requireId(input.id, "id");
    const rows = await readRecords(ctx.credential, "helpdesk.ticket", [id], [
      "id",
      "name",
      "partner_id",
      "partner_email",
      "team_id",
      "stage_id",
      "user_id",
      "priority",
      "description",
      "create_date",
    ]);
    const r = rows[0];
    if (!r) throw new Error(`Ticket #${id} not found`);

    return {
      ticket: {
        id: r.id,
        name: str(r.name),
        customer_id: m2oId(r.partner_id),
        customer: m2oName(r.partner_id) || null,
        customer_email: str(r.partner_email) || null,
        team_id: m2oId(r.team_id),
        team: m2oName(r.team_id) || null,
        stage_id: m2oId(r.stage_id),
        stage: m2oName(r.stage_id) || null,
        assignee_id: m2oId(r.user_id),
        assignee: m2oName(r.user_id) || null,
        priority: str(r.priority) || "0",
        description: stripHtml(r.description) || null,
        created_at: str(r.create_date) || null,
        url: recordUrl(ctx.credential, "helpdesk.ticket", r.id),
      },
    };
  },
});
