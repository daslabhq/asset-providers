import { defineTool } from "@daslabhq/integration";
import { createRecord, recordUrl, requireId, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_create_invoice",
  description:
    "Create a draft customer invoice (out_invoice) or vendor bill (in_invoice) in Odoo. Draft invoices do not affect the general ledger until posted via odoo_post_invoice.",
  requiresApproval: true,
  input: {
    partner_id: { type: "number", description: "Customer or vendor res.partner ID." },
    move_type: {
      type: "string",
      description: "Document type (default 'out_invoice').",
      enum: ["out_invoice", "out_refund", "in_invoice", "in_refund"],
    },
    invoice_date: { type: "string", description: "Invoice date (YYYY-MM-DD)." },
    invoice_date_due: { type: "string", description: "Due date (YYYY-MM-DD)." },
    ref: { type: "string", description: "Optional vendor bill reference or customer PO." },
    lines: {
      type: "array",
      description: "Invoice lines: [{ name, product_id?, quantity?, price_unit?, discount? }].",
      items: {
        type: "object",
        properties: {
          name: { type: "string", description: "Line description." },
          product_id: { type: "number", description: "Optional product.product (variant) ID." },
          quantity: { type: "number", description: "Quantity (default 1)." },
          price_unit: { type: "number", description: "Unit price." },
          discount: { type: "number", description: "Optional discount percentage." },
        },
      },
    },
  },
  required: ["partner_id", "lines"],
  async run(
    input: {
      partner_id: number;
      move_type?: string;
      invoice_date?: string;
      invoice_date_due?: string;
      ref?: string;
      lines: Array<{ name?: string; product_id?: number; quantity?: number; price_unit?: number; discount?: number }>;
    },
    ctx: { credential: OdooCredential },
  ) {
    const partnerId = requireId(input.partner_id, "partner_id");
    if (!Array.isArray(input.lines) || input.lines.length === 0) {
      throw new Error("lines must be a non-empty array");
    }

    const invoiceLines = input.lines.map((l) => {
      const vals: Record<string, unknown> = {
        quantity: l.quantity != null ? Number(l.quantity) : 1,
      };
      if (l.product_id != null) vals.product_id = requireId(l.product_id, "lines[].product_id");
      if (l.name) vals.name = l.name;
      if (l.price_unit != null) vals.price_unit = Number(l.price_unit);
      if (l.discount != null) vals.discount = Number(l.discount);
      return [0, 0, vals];
    });

    const values: Record<string, unknown> = {
      move_type: input.move_type || "out_invoice",
      partner_id: partnerId,
      invoice_line_ids: invoiceLines,
    };
    if (input.invoice_date) values.invoice_date = input.invoice_date;
    if (input.invoice_date_due) values.invoice_date_due = input.invoice_date_due;
    if (input.ref) values.ref = input.ref;

    const id = await createRecord(ctx.credential, "account.move", values);
    return { created: true, state: "draft", id, url: recordUrl(ctx.credential, "account.move", id) };
  },
});
