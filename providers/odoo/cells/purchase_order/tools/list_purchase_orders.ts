import { defineTool } from "@daslabhq/integration";
import { clampLimit, formatMoney, m2oId, m2oName, num, recordUrl, searchRead, str, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_list_purchase_orders",
  description:
    "List supplier RFQs and purchase orders (purchase.order) in Odoo. Filter by state (draft, sent, to approve, purchase, done, cancel), partner_id (vendor), or search text. Requires the Purchase app.",
  readOnly: true,
  input: {
    search: { type: "string", description: "Matches PO number, vendor name, vendor reference, or origin." },
    state: {
      type: "string",
      description: "Filter by purchase order state.",
      enum: ["draft", "sent", "to approve", "purchase", "done", "cancel"],
    },
    partner_id: { type: "number", description: "Filter by vendor res.partner ID." },
    limit: { type: "number", description: "Max purchase orders to return (default 25, max 200)." },
    offset: { type: "number", description: "Pagination offset." },
  },
  async run(
    input: { search?: string; state?: string; partner_id?: number; limit?: number; offset?: number },
    ctx: { credential: OdooCredential },
  ) {
    const domain: unknown[] = [];
    if (input.state) domain.push(["state", "=", input.state]);
    if (input.partner_id) domain.push(["partner_id", "=", Number(input.partner_id)]);
    const q = String(input.search ?? "").trim();
    if (q) {
      domain.push("|", "|", "|", ["name", "ilike", q], ["partner_id.name", "ilike", q], ["partner_ref", "ilike", q], ["origin", "ilike", q]);
    }

    const rows = await searchRead(ctx.credential, "purchase.order", domain, {
      fields: [
        "id",
        "name",
        "partner_id",
        "partner_ref",
        "state",
        "date_order",
        "date_planned",
        "origin",
        "amount_untaxed",
        "amount_tax",
        "amount_total",
        "currency_id",
      ],
      order: "date_order desc, id desc",
      limit: clampLimit(input.limit, 25, 200),
      offset: input.offset ?? 0,
    });

    return {
      count: rows.length,
      purchase_orders: rows.map((r: any) => ({
        id: r.id,
        name: str(r.name),
        vendor_id: m2oId(r.partner_id),
        vendor: m2oName(r.partner_id) || null,
        vendor_ref: str(r.partner_ref) || null,
        state: str(r.state),
        date_order: str(r.date_order) || null,
        date_planned: str(r.date_planned) || null,
        origin: str(r.origin) || null,
        amount_untaxed: num(r.amount_untaxed),
        amount_tax: num(r.amount_tax),
        amount_total: num(r.amount_total),
        currency: m2oName(r.currency_id) || null,
        total_formatted: formatMoney(r.amount_total, r.currency_id),
        url: recordUrl(ctx.credential, "purchase.order", r.id),
      })),
    };
  },
});
