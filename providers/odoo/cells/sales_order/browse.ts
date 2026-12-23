import { defineBrowse } from "@daslabhq/integration";
import { formatMoney, m2oName, recordUrl, searchRead, str, type OdooCredential } from "../../lib/client";

const STATE_LABEL: Record<string, string> = {
  draft: "Quotation",
  sent: "Quotation Sent",
  sale: "Sales Order",
  done: "Locked",
  cancel: "Cancelled",
};

export default defineBrowse(async ({ search }, ctx: { credential: OdooCredential }) => {
  const q = String(search || "").trim();
  const domain: unknown[] = [];
  if (q) {
    domain.push("|", "|", ["name", "ilike", q], ["partner_id.name", "ilike", q], ["client_order_ref", "ilike", q]);
  }

  const rows = await searchRead(ctx.credential, "sale.order", domain, {
    fields: ["id", "name", "partner_id", "state", "amount_total", "currency_id", "date_order"],
    order: "date_order desc, id desc",
    limit: 50,
  });

  return {
    items: rows.map((r: any) => {
      const name = str(r.name) || `Order #${r.id}`;
      const customer = m2oName(r.partner_id);
      const state = STATE_LABEL[str(r.state)] || str(r.state);
      const total = formatMoney(r.amount_total, r.currency_id);
      const date = str(r.date_order).slice(0, 10);
      return {
        id: String(r.id),
        name,
        description: [customer, total, state].filter(Boolean).join(" · "),
        metadata: {
          name,
          record_id: String(r.id),
          customer,
          state,
          total,
          date,
          url: recordUrl(ctx.credential, "sale.order", r.id),
        },
      };
    }),
  };
});
