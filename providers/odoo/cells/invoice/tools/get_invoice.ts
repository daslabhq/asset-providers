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

export default defineTool({
  name: "odoo_get_invoice",
  description: "Fetch a single Odoo invoice or vendor bill (account.move) by ID, including invoice line items.",
  readOnly: true,
  input: {
    id: { type: "number", description: "Numeric account.move ID." },
  },
  required: ["id"],
  async run(input: { id: number }, ctx: { credential: OdooCredential }) {
    const id = requireId(input.id, "id");
    const rows = await readRecords(ctx.credential, "account.move", [id], [
      "id",
      "name",
      "partner_id",
      "move_type",
      "state",
      "payment_state",
      "invoice_date",
      "invoice_date_due",
      "invoice_origin",
      "ref",
      "amount_untaxed",
      "amount_tax",
      "amount_total",
      "amount_residual",
      "currency_id",
      "invoice_line_ids",
    ]);
    const inv = rows[0];
    if (!inv) throw new Error(`Invoice #${id} not found`);

    const lineIds: number[] = Array.isArray(inv.invoice_line_ids) ? inv.invoice_line_ids : [];
    const lines = lineIds.length
      ? await readRecords(ctx.credential, "account.move.line", lineIds, [
          "id",
          "product_id",
          "name",
          "quantity",
          "price_unit",
          "discount",
          "price_subtotal",
          "account_id",
        ])
      : [];

    return {
      invoice: {
        id: inv.id,
        name: str(inv.name) && str(inv.name) !== "/" ? str(inv.name) : `Draft #${inv.id}`,
        partner_id: m2oId(inv.partner_id),
        partner: m2oName(inv.partner_id) || null,
        move_type: str(inv.move_type),
        state: str(inv.state),
        payment_state: str(inv.payment_state),
        invoice_date: str(inv.invoice_date) || null,
        due_date: str(inv.invoice_date_due) || null,
        origin: str(inv.invoice_origin) || null,
        ref: str(inv.ref) || null,
        amount_untaxed: num(inv.amount_untaxed),
        amount_tax: num(inv.amount_tax),
        amount_total: num(inv.amount_total),
        amount_residual: num(inv.amount_residual),
        currency: m2oName(inv.currency_id) || null,
        total_formatted: formatMoney(inv.amount_total, inv.currency_id),
        residual_formatted: formatMoney(inv.amount_residual, inv.currency_id),
        lines: lines.map((l: any) => ({
          id: l.id,
          product_id: m2oId(l.product_id),
          product: m2oName(l.product_id) || null,
          name: str(l.name),
          quantity: num(l.quantity),
          price_unit: num(l.price_unit),
          discount: num(l.discount),
          subtotal: num(l.price_subtotal),
          account: m2oName(l.account_id) || null,
        })),
        url: recordUrl(ctx.credential, "account.move", inv.id),
      },
    };
  },
});
