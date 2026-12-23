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
  draft: "RFQ",
  sent: "RFQ Sent",
  "to approve": "To Approve",
  purchase: "Purchase Order",
  done: "Locked",
  cancel: "Cancelled",
};

export default defineTool({
  name: "odoo_get_purchase_order",
  description: "Fetch a single Odoo purchase order (purchase.order) by ID, including order lines with ordered, received, and billed quantities.",
  readOnly: true,
  input: {
    id: { type: "number", description: "Numeric purchase.order ID." },
  },
  required: ["id"],
  async run(input: { id: number }, ctx: { credential: OdooCredential }) {
    const id = requireId(input.id, "id");
    const rows = await readRecords(ctx.credential, "purchase.order", [id], [
      "id",
      "name",
      "partner_id",
      "partner_ref",
      "user_id",
      "state",
      "date_order",
      "date_planned",
      "origin",
      "amount_untaxed",
      "amount_tax",
      "amount_total",
      "currency_id",
      "order_line",
    ]);
    const po = rows[0];
    if (!po) throw new Error(`Purchase order #${id} not found`);

    const lineIds: number[] = Array.isArray(po.order_line) ? po.order_line : [];
    const lines = lineIds.length
      ? await readRecords(ctx.credential, "purchase.order.line", lineIds, [
          "id",
          "product_id",
          "name",
          "product_qty",
          "qty_received",
          "qty_invoiced",
          "price_unit",
          "price_subtotal",
          "date_planned",
        ])
      : [];

    return {
      purchase_order: {
        id: po.id,
        name: str(po.name),
        vendor_id: m2oId(po.partner_id),
        vendor: m2oName(po.partner_id) || null,
        vendor_ref: str(po.partner_ref) || null,
        buyer: m2oName(po.user_id) || null,
        state: str(po.state),
        state_label: STATE_LABEL[str(po.state)] || str(po.state),
        date_order: str(po.date_order) || null,
        date_planned: str(po.date_planned) || null,
        origin: str(po.origin) || null,
        amount_untaxed: num(po.amount_untaxed),
        amount_tax: num(po.amount_tax),
        amount_total: num(po.amount_total),
        currency: m2oName(po.currency_id) || null,
        total_formatted: formatMoney(po.amount_total, po.currency_id),
        lines: lines.map((l: any) => ({
          id: l.id,
          product_id: m2oId(l.product_id),
          product: m2oName(l.product_id) || null,
          name: str(l.name),
          qty: num(l.product_qty),
          qty_received: num(l.qty_received),
          qty_invoiced: num(l.qty_invoiced),
          price_unit: num(l.price_unit),
          subtotal: num(l.price_subtotal),
          subtotal_formatted: formatMoney(l.price_subtotal, po.currency_id),
          date_planned: str(l.date_planned) || null,
        })),
        url: recordUrl(ctx.credential, "purchase.order", po.id),
      },
    };
  },
});
