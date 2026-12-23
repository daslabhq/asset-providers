import { defineTool } from "@daslabhq/integration";
import { formatMoney, m2oId, m2oName, num, readRecords, recordUrl, requireId, str, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_get_opportunity",
  description: "Fetch full details of a CRM lead or opportunity (crm.lead) by numeric ID.",
  readOnly: true,
  input: {
    id: { type: "number", description: "Numeric crm.lead ID." },
  },
  required: ["id"],
  async run(input: { id: number }, ctx: { credential: OdooCredential }) {
    const id = requireId(input.id, "id");
    const rows = await readRecords(ctx.credential, "crm.lead", [id], [
      "id",
      "name",
      "type",
      "partner_id",
      "stage_id",
      "user_id",
      "team_id",
      "expected_revenue",
      "probability",
      "date_deadline",
      "priority",
      "company_currency",
      "email_from",
      "phone",
      "description",
    ]);
    const r = rows[0];
    if (!r) throw new Error(`Opportunity #${id} not found`);

    return {
      opportunity: {
        id: r.id,
        name: str(r.name),
        type: str(r.type),
        customer_id: m2oId(r.partner_id),
        customer: m2oName(r.partner_id) || null,
        stage_id: m2oId(r.stage_id),
        stage: m2oName(r.stage_id) || null,
        salesperson: m2oName(r.user_id) || null,
        sales_team: m2oName(r.team_id) || null,
        expected_revenue: num(r.expected_revenue),
        revenue_formatted: formatMoney(r.expected_revenue, r.company_currency),
        probability: num(r.probability),
        date_deadline: str(r.date_deadline) || null,
        priority: str(r.priority) || "0",
        email: str(r.email_from) || null,
        phone: str(r.phone) || null,
        description: str(r.description) || null,
        url: recordUrl(ctx.credential, "crm.lead", r.id),
      },
    };
  },
});
