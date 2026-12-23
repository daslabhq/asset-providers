import { defineTool } from "@daslabhq/integration";
import { createRecord, recordUrl, requireId, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_create_sales_order",
  description:
    "Create a new draft quotation (sale.order) in Odoo with one or more product lines. Note: product_id on order lines is the product.product (variant) ID — call odoo_get_product to read variant_ids if you only have a product.template ID.",
  requiresApproval: true,
  input: {
    partner_id: { type: "number", description: "Customer res.partner ID." },
    client_order_ref: { type: "string", description: "Optional customer PO / reference number." },
    validity_date: { type: "string", description: "Optional expiration date (YYYY-MM-DD)." },
    note: { type: "string", description: "Optional terms/notes shown on the quotation." },
    lines: {
      type: "array",
      description: "Order lines: [{ product_id, quantity, price_unit?, discount?, name? }].",
      items: {
        type: "object",
        properties: {
          product_id: { type: "number", description: "product.product (variant) ID." },
          quantity: { type: "number", description: "Ordered quantity (default 1)." },
          price_unit: { type: "number", description: "Optional override unit price." },
          discount: { type: "number", description: "Optional discount percentage (0–100)." },
          name: { type: "string", description: "Optional line description override." },
        },
        required: ["product_id"],
      },
    },
  },
  required: ["partner_id", "lines"],
  async run(
    input: {
      partner_id: number;
      client_order_ref?: string;
      validity_date?: string;
      note?: string;
      lines: Array<{ product_id: number; quantity?: number; price_unit?: number; discount?: number; name?: string }>;
    },
    ctx: { credential: OdooCredential },
  ) {
    const partnerId = requireId(input.partner_id, "partner_id");
    if (!Array.isArray(input.lines) || input.lines.length === 0) {
      throw new Error("lines must be a non-empty array");
    }

    const orderLines = input.lines.map((l) => {
      const lineVals: Record<string, unknown> = {
        product_id: requireId(l.product_id, "lines[].product_id"),
        product_uom_qty: l.quantity != null ? Number(l.quantity) : 1,
      };
      if (l.price_unit != null) lineVals.price_unit = Number(l.price_unit);
      if (l.discount != null) lineVals.discount = Number(l.discount);
      if (l.name) lineVals.name = l.name;
      return [0, 0, lineVals];
    });

    const values: Record<string, unknown> = {
      partner_id: partnerId,
      order_line: orderLines,
    };
    if (input.client_order_ref) values.client_order_ref = input.client_order_ref;
    if (input.validity_date) values.validity_date = input.validity_date;
    if (input.note) values.note = input.note;

    const id = await createRecord(ctx.credential, "sale.order", values);
    return { created: true, state: "draft", id, url: recordUrl(ctx.credential, "sale.order", id) };
  },
});
