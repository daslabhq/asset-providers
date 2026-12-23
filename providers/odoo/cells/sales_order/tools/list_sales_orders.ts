import { defineTool } from "@daslabhq/integration";
import { clampLimit, formatMoney, m2oId, m2oName, num, recordUrl, searchRead, str, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_list_sales_orders",
  description:
    "List quotations and sales orders (sale.order) in Odoo. Filter by state (draft, sent, sale, cancel), partner_id, invoice_status, or search text.",
  readOnly: true,
  input: {
    search: { type: "string", description: "Matches order number, customer name, or customer PO reference." },
    state: {
      type: "string",
      description: "Filter by order state.",
      enum: ["draft", "sent", "sale", "cancel"],
    },
    partner_id: { type: "number", description: "Filter by customer res.partner ID." },
    invoice_status: {
      type: "string",
      description: "Filter by invoice status.",
      enum: ["upselling", "invoiced", "to invoice", "no"],
    },
    limit: { type: "number", description: "Max orders to return (default 25, max 200)." },
    offset: { type: "number", description: "Pagination offset." },
  },
  async run(
    input: {
      search?: string;
      state?: string;
      partner_id?: number;
      invoice_status?: string;
      limit?: number;
      offset?: number;
    },
    ctx: { credential: OdooCredential },
  ) {
    const domain: unknown[] = [];
    if (input.state) domain.push(["state", "=", input.state]);
    if (input.partner_id) domain.push(["partner_id", "=", Number(input.partner_id)]);
    if (input.invoice_status) domain.push(["invoice_status", "=", input.invoice_status]);
    const q = String(input.search ?? "").trim();
    if (q) {
      domain.push("|", "|", ["name", "ilike", q], ["partner_id.name", "ilike", q], ["client_order_ref", "ilike", q]);
    }

    const rows = await searchRead(ctx.credential, "sale.order", domain, {
      fields: [
        "id",
        "name",
        "partner_id",
        "user_id",
        "state",
        "invoice_status",
        "date_order",
        "amount_untaxed",
        "amount_tax",
        "amount_total",
        "currency_id",
        "client_order_ref",
      ],
      order: "date_order desc, id desc",
      limit: clampLimit(input.limit, 25, 200),
      offset: input.offset ?? 0,
    });

    return {
      count: rows.length,
      orders: rows.map((r: any) => ({
        id: r.id,
        name: str(r.name),
        customer_id: m2oId(r.partner_id),
        customer: m2oName(r.partner_id) || null,
        salesperson: m2oName(r.user_id) || null,
        state: str(r.state),
        invoice_status: str(r.invoice_status) || null,
        date_order: str(r.date_order) || null,
        amount_untaxed: num(r.amount_untaxed),
        amount_tax: num(r.amount_tax),
        amount_total: num(r.amount_total),
        currency: m2oName(r.currency_id) || null,
        total_formatted: formatMoney(r.amount_total, r.currency_id),
        client_order_ref: str(r.client_order_ref) || null,
        url: recordUrl(ctx.credential, "sale.order", r.id),
      })),
    };
  },
});
