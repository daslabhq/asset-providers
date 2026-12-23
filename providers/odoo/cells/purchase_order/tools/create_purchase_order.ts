import { defineTool } from "@daslabhq/integration";
import { createRecord, recordUrl, requireId, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_create_purchase_order",
  description:
    "Create a new draft Request for Quotation (purchase.order) in Odoo with one or more product lines. Note: product_id is the product.product (variant) ID — call odoo_get_product to read variant_ids if needed.",
  requiresApproval: true,
  input: {
    partner_id: { type: "number", description: "Vendor res.partner ID." },
    partner_ref: { type: "string", description: "Optional vendor quotation or reference number." },
    origin: { type: "string", description: "Optional source document reference." },
    date_planned: { type: "string", description: "Optional expected arrival date (YYYY-MM-DD or YYYY-MM-DD HH:MM:SS)." },
    lines: {
      type: "array",
      description: "PO lines: [{ product_id, quantity, price_unit?, name? }].",
      items: {
        type: "object",
        properties: {
          product_id: { type: "number", description: "product.product (variant) ID." },
          quantity: { type: "number", description: "Ordered quantity (default 1)." },
          price_unit: { type: "number", description: "Unit purchase price." },
          name: { type: "string", description: "Optional line description." },
        },
        required: ["product_id"],
      },
    },
  },
  required: ["partner_id", "lines"],
  async run(
    input: {
      partner_id: number;
      partner_ref?: string;
      origin?: string;
      date_planned?: string;
      lines: Array<{ product_id: number; quantity?: number; price_unit?: number; name?: string }>;
    },
    ctx: { credential: OdooCredential },
  ) {
    const partnerId = requireId(input.partner_id, "partner_id");
    if (!Array.isArray(input.lines) || input.lines.length === 0) {
      throw new Error("lines must be a non-empty array");
    }

    const orderLines = input.lines.map((l) => {
      const vals: Record<string, unknown> = {
        product_id: requireId(l.product_id, "lines[].product_id"),
        product_qty: l.quantity != null ? Number(l.quantity) : 1,
      };
      if (l.price_unit != null) vals.price_unit = Number(l.price_unit);
      if (l.name) vals.name = l.name;
      return [0, 0, vals];
    });

    const values: Record<string, unknown> = {
      partner_id: partnerId,
      order_line: orderLines,
    };
    if (input.partner_ref) values.partner_ref = input.partner_ref;
    if (input.origin) values.origin = input.origin;
    if (input.date_planned) values.date_planned = input.date_planned;

    const id = await createRecord(ctx.credential, "purchase.order", values);
    return { created: true, state: "draft", id, url: recordUrl(ctx.credential, "purchase.order", id) };
  },
});
