import { defineBrowse } from "@daslabhq/integration";
import { formatMoney, m2oName, num, recordUrl, searchRead, str, type OdooCredential } from "../../lib/client";

export default defineBrowse(async ({ search }, ctx: { credential: OdooCredential }) => {
  const q = String(search || "").trim();
  const domain: unknown[] = [["active", "=", true]];
  if (q) {
    domain.push("|", "|", ["name", "ilike", q], ["partner_id.name", "ilike", q], ["email_from", "ilike", q]);
  }

  const rows = await searchRead(ctx.credential, "crm.lead", domain, {
    fields: ["id", "name", "partner_id", "stage_id", "expected_revenue", "probability", "company_currency", "type"],
    order: "priority desc, expected_revenue desc, id desc",
    limit: 50,
  });

  return {
    items: rows.map((r: any) => {
      const name = str(r.name) || `Lead #${r.id}`;
      const customer = m2oName(r.partner_id);
      const stage = m2oName(r.stage_id) || str(r.type);
      const revenue = formatMoney(r.expected_revenue, r.company_currency);
      const probability = `${Math.round(num(r.probability))}%`;
      return {
        id: String(r.id),
        name,
        description: [stage, customer, revenue].filter(Boolean).join(" · "),
        metadata: {
          name,
          record_id: String(r.id),
          customer,
          stage,
          revenue,
          probability,
          url: recordUrl(ctx.credential, "crm.lead", r.id),
        },
      };
    }),
  };
});
