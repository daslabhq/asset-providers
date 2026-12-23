import { defineTool } from "@daslabhq/integration";
import { clampLimit, formatMoney, m2oId, m2oName, num, recordUrl, searchRead, str, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_list_opportunities",
  description:
    "List CRM leads and pipeline opportunities (crm.lead) in Odoo. Filter by search query, stage_id, partner_id, or type ('lead' or 'opportunity'). Requires the CRM app.",
  readOnly: true,
  input: {
    search: { type: "string", description: "Matches opportunity title, customer name, or email." },
    type: { type: "string", description: "Filter by CRM record type.", enum: ["lead", "opportunity"] },
    stage_id: { type: "number", description: "Filter by crm.stage ID." },
    partner_id: { type: "number", description: "Filter by customer res.partner ID." },
    limit: { type: "number", description: "Max opportunities to return (default 25, max 200)." },
    offset: { type: "number", description: "Pagination offset." },
  },
  async run(
    input: { search?: string; type?: string; stage_id?: number; partner_id?: number; limit?: number; offset?: number },
    ctx: { credential: OdooCredential },
  ) {
    const domain: unknown[] = [["active", "=", true]];
    if (input.type) domain.push(["type", "=", input.type]);
    if (input.stage_id) domain.push(["stage_id", "=", Number(input.stage_id)]);
    if (input.partner_id) domain.push(["partner_id", "=", Number(input.partner_id)]);
    const q = String(input.search ?? "").trim();
    if (q) {
      domain.push("|", "|", ["name", "ilike", q], ["partner_id.name", "ilike", q], ["email_from", "ilike", q]);
    }

    const rows = await searchRead(ctx.credential, "crm.lead", domain, {
      fields: [
        "id",
        "name",
        "type",
        "partner_id",
        "stage_id",
        "user_id",
        "expected_revenue",
        "probability",
        "date_deadline",
        "priority",
        "company_currency",
        "email_from",
        "phone",
      ],
      order: "priority desc, expected_revenue desc, id desc",
      limit: clampLimit(input.limit, 25, 200),
      offset: input.offset ?? 0,
    });

    return {
      count: rows.length,
      opportunities: rows.map((r: any) => ({
        id: r.id,
        name: str(r.name),
        type: str(r.type),
        customer_id: m2oId(r.partner_id),
        customer: m2oName(r.partner_id) || null,
        stage_id: m2oId(r.stage_id),
        stage: m2oName(r.stage_id) || null,
        salesperson: m2oName(r.user_id) || null,
        expected_revenue: num(r.expected_revenue),
        revenue_formatted: formatMoney(r.expected_revenue, r.company_currency),
        probability: num(r.probability),
        date_deadline: str(r.date_deadline) || null,
        priority: str(r.priority) || "0",
        email: str(r.email_from) || null,
        phone: str(r.phone) || null,
        url: recordUrl(ctx.credential, "crm.lead", r.id),
      })),
    };
  },
});
