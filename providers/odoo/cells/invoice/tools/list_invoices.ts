import { defineTool } from "@daslabhq/integration";
import { clampLimit, formatMoney, m2oId, m2oName, num, recordUrl, searchRead, str, type OdooCredential } from "../../../lib/client";

const INVOICE_TYPES = ["out_invoice", "out_refund", "in_invoice", "in_refund"];

export default defineTool({
  name: "odoo_list_invoices",
  description:
    "List customer invoices, credit notes, and vendor bills (account.move) in Odoo. Filter by move_type, state (draft/posted/cancel), payment_state (not_paid/partial/in_payment/paid), partner_id, or unpaid_only.",
  readOnly: true,
  input: {
    search: { type: "string", description: "Matches invoice number, partner name, or reference." },
    move_type: {
      type: "string",
      description: "Filter by document type (default: all invoices & bills).",
      enum: ["out_invoice", "out_refund", "in_invoice", "in_refund"],
    },
    state: {
      type: "string",
      description: "Filter by posting state.",
      enum: ["draft", "posted", "cancel"],
    },
    payment_state: {
      type: "string",
      description: "Filter by payment state.",
      enum: ["not_paid", "partial", "in_payment", "paid", "reversed"],
    },
    unpaid_only: { type: "boolean", description: "Shortcut: posted documents with amount_residual > 0." },
    partner_id: { type: "number", description: "Filter by partner res.partner ID." },
    limit: { type: "number", description: "Max documents to return (default 25, max 200)." },
    offset: { type: "number", description: "Pagination offset." },
  },
  async run(
    input: {
      search?: string;
      move_type?: string;
      state?: string;
      payment_state?: string;
      unpaid_only?: boolean;
      partner_id?: number;
      limit?: number;
      offset?: number;
    },
    ctx: { credential: OdooCredential },
  ) {
    const domain: unknown[] = input.move_type
      ? [["move_type", "=", input.move_type]]
      : [["move_type", "in", INVOICE_TYPES]];
    if (input.state) domain.push(["state", "=", input.state]);
    if (input.payment_state) domain.push(["payment_state", "=", input.payment_state]);
    if (input.unpaid_only) {
      domain.push(["state", "=", "posted"], ["payment_state", "in", ["not_paid", "partial"]]);
    }
    if (input.partner_id) domain.push(["partner_id", "=", Number(input.partner_id)]);
    const q = String(input.search ?? "").trim();
    if (q) {
      domain.push("|", "|", ["name", "ilike", q], ["partner_id.name", "ilike", q], ["ref", "ilike", q]);
    }

    const rows = await searchRead(ctx.credential, "account.move", domain, {
      fields: [
        "id",
        "name",
        "partner_id",
        "move_type",
        "state",
        "payment_state",
        "invoice_date",
        "invoice_date_due",
        "amount_untaxed",
        "amount_tax",
        "amount_total",
        "amount_residual",
        "currency_id",
        "ref",
      ],
      order: "invoice_date desc, id desc",
      limit: clampLimit(input.limit, 25, 200),
      offset: input.offset ?? 0,
    });

    return {
      count: rows.length,
      invoices: rows.map((r: any) => ({
        id: r.id,
        name: str(r.name) && str(r.name) !== "/" ? str(r.name) : `Draft #${r.id}`,
        partner_id: m2oId(r.partner_id),
        partner: m2oName(r.partner_id) || null,
        move_type: str(r.move_type),
        state: str(r.state),
        payment_state: str(r.payment_state),
        invoice_date: str(r.invoice_date) || null,
        due_date: str(r.invoice_date_due) || null,
        amount_untaxed: num(r.amount_untaxed),
        amount_tax: num(r.amount_tax),
        amount_total: num(r.amount_total),
        amount_residual: num(r.amount_residual),
        currency: m2oName(r.currency_id) || null,
        total_formatted: formatMoney(r.amount_total, r.currency_id),
        residual_formatted: formatMoney(r.amount_residual, r.currency_id),
        ref: str(r.ref) || null,
        url: recordUrl(ctx.credential, "account.move", r.id),
      })),
    };
  },
});
