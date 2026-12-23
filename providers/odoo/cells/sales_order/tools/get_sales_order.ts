import { defineTool } from "@daslabhq/integration";
import {
  formatMoney,
  m2oId,
  m2oName,
  num,
  readRecords,
  recordUrl,
  requireId,
  str,
  type OdooCredential,
} from "../../../lib/client";

const STATE_LABEL: Record<string, string> = {
  draft: "Quotation",
  sent: "Quotation Sent",
  sale: "Sales Order",
  done: "Locked",
  cancel: "Cancelled",
};

export default defineTool({
  name: "odoo_get_sales_order",
  description: "Fetch a single Odoo sales order (sale.order) by ID, including all order lines with quantities, unit prices, and subtotals.",
  readOnly: true,
  input: {
    id: { type: "number", description: "Numeric sale.order ID." },
  },
  required: ["id"],
  async run(input: { id: number }, ctx: { credential: OdooCredential }) {
    const id = requireId(input.id, "id");
    const rows = await readRecords(ctx.credential, "sale.order", [id], [
      "id",
      "name",
      "partner_id",
      "user_id",
      "state",
      "invoice_status",
      "date_order",
      "validity_date",
      "commitment_date",
      "amount_untaxed",
      "amount_tax",
      "amount_total",
      "currency_id",
      "client_order_ref",
      "note",
      "order_line",
      "invoice_ids",
    ]);
    const o = rows[0];
    if (!o) throw new Error(`Sales order #${id} not found`);

    const lineIds: number[] = Array.isArray(o.order_line) ? o.order_line : [];
    const lines = lineIds.length
      ? await readRecords(ctx.credential, "sale.order.line", lineIds, [
          "id",
          "product_id",
          "name",
          "product_uom_qty",
          "qty_delivered",
          "qty_invoiced",
          "price_unit",
          "discount",
          "price_subtotal",
        ])
      : [];

    return {
      order: {
        id: o.id,
        name: str(o.name),
        customer_id: m2oId(o.partner_id),
        customer: m2oName(o.partner_id) || null,
        salesperson: m2oName(o.user_id) || null,
        state: str(o.state),
        state_label: STATE_LABEL[str(o.state)] || str(o.state),
        invoice_status: str(o.invoice_status) || null,
        date_order: str(o.date_order) || null,
        validity_date: str(o.validity_date) || null,
        commitment_date: str(o.commitment_date) || null,
        amount_untaxed: num(o.amount_untaxed),
        amount_tax: num(o.amount_tax),
        amount_total: num(o.amount_total),
        currency: m2oName(o.currency_id) || null,
        total_formatted: formatMoney(o.amount_total, o.currency_id),
        client_order_ref: str(o.client_order_ref) || null,
        invoice_ids: Array.isArray(o.invoice_ids) ? o.invoice_ids : [],
        lines: lines.map((l: any) => ({
          id: l.id,
          product_id: m2oId(l.product_id),
          product: m2oName(l.product_id) || null,
          name: str(l.name),
          qty: num(l.product_uom_qty),
          qty_delivered: num(l.qty_delivered),
          qty_invoiced: num(l.qty_invoiced),
          price_unit: num(l.price_unit),
          discount: num(l.discount),
          subtotal: num(l.price_subtotal),
          subtotal_formatted: formatMoney(l.price_subtotal, o.currency_id),
        })),
        url: recordUrl(ctx.credential, "sale.order", o.id),
      },
    };
  },
});
