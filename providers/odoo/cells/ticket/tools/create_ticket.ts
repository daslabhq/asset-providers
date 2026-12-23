import { defineTool } from "@daslabhq/integration";
import { createRecord, recordUrl, requireText, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_create_ticket",
  description: "Create a new support ticket in Odoo Helpdesk (helpdesk.ticket).",
  requiresApproval: true,
  input: {
    name: { type: "string", description: "Ticket subject / title." },
    partner_id: { type: "number", description: "Optional customer res.partner ID." },
    team_id: { type: "number", description: "Optional helpdesk.team ID." },
    stage_id: { type: "number", description: "Optional helpdesk.stage ID." },
    user_id: { type: "number", description: "Optional assigned res.users ID." },
    priority: { type: "string", description: "Priority: '0' (Low) through '3' (Urgent).", enum: ["0", "1", "2", "3"] },
    description: { type: "string", description: "Issue details (plain text or simple HTML)." },
  },
  required: ["name"],
  async run(input: Record<string, any>, ctx: { credential: OdooCredential }) {
    const values: Record<string, unknown> = {
      name: requireText(input.name, "name"),
    };
    for (const key of ["partner_id", "team_id", "stage_id", "user_id", "priority", "description"]) {
      if (input[key] !== undefined) values[key] = input[key];
    }
    const id = await createRecord(ctx.credential, "helpdesk.ticket", values);
    return { created: true, id, url: recordUrl(ctx.credential, "helpdesk.ticket", id) };
  },
});
