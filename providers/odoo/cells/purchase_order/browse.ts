import { defineBrowse } from "@daslabhq/integration";
import { formatMoney, m2oName, recordUrl, searchRead, str, type OdooCredential } from "../../lib/client";

const STATE_LABEL: Record<string, string> = {
  draft: "RFQ",
  sent: "RFQ Sent",
  "to approve": "To Approve",
  purchase: "Purchase Order",
  done: "Locked",
  cancel: "Cancelled",
};

export default defineBrowse(async ({ search }, ctx: { credential: OdooCredential }) => {
  const q = String(search || "").trim();
  const domain: unknown[] = [];
  if (q) {
    domain.push("|", "|", ["name", "ilike", q], ["partner_id.name", "ilike", q], ["origin", "ilike", q]);
  }

  const rows = await searchRead(ctx.credential, "purchase.order", domain, {
    fields: ["id", "name", "partner_id", "state", "amount_total", "currency_id", "date_planned"],
    order: "date_order desc, id desc",
    limit: 50,
  });

  return {
    items: rows.map((r: any) => {
      const name = str(r.name) || `PO #${r.id}`;
      const vendor = m2oName(r.partner_id);
      const state = STATE_LABEL[str(r.state)] || str(r.state);
      const total = formatMoney(r.amount_total, r.currency_id);
      const planned = str(r.date_planned).slice(0, 10);
      return {
        id: String(r.id),
        name,
        description: [vendor, total, state].filter(Boolean).join(" · "),
        metadata: {
          name,
          record_id: String(r.id),
          vendor,
          state,
          total,
          planned,
          url: recordUrl(ctx.credential, "purchase.order", r.id),
        },
      };
    }),
  };
});
