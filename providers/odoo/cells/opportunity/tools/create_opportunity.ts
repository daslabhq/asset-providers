import { defineTool } from "@daslabhq/integration";
import { createRecord, recordUrl, requireText, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_create_opportunity",
  description: "Create a new CRM lead or opportunity (crm.lead) in Odoo.",
  requiresApproval: true,
  input: {
    name: { type: "string", description: "Opportunity or lead title." },
    type: { type: "string", description: "Record type (default 'opportunity').", enum: ["opportunity", "lead"] },
    partner_id: { type: "number", description: "Optional linked customer res.partner ID." },
    expected_revenue: { type: "number", description: "Expected deal value." },
    probability: { type: "number", description: "Win probability percentage (0–100)." },
    stage_id: { type: "number", description: "Optional crm.stage ID." },
    date_deadline: { type: "string", description: "Expected closing date (YYYY-MM-DD)." },
    email_from: { type: "string", description: "Contact email." },
    phone: { type: "string", description: "Contact phone." },
    description: { type: "string", description: "Internal notes." },
  },
  required: ["name"],
  async run(input: Record<string, any>, ctx: { credential: OdooCredential }) {
    const values: Record<string, unknown> = {
      name: requireText(input.name, "name"),
      type: input.type || "opportunity",
    };
    for (const key of ["partner_id", "expected_revenue", "probability", "stage_id", "date_deadline", "email_from", "phone", "description"]) {
      if (input[key] !== undefined) values[key] = input[key];
    }
    const id = await createRecord(ctx.credential, "crm.lead", values);
    return { created: true, id, url: recordUrl(ctx.credential, "crm.lead", id) };
  },
});
