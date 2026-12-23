import { defineTool } from "@daslabhq/integration";
import { createRecord, recordUrl, requireText, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_create_product",
  description: "Create a new product (product.template) in Odoo.",
  requiresApproval: true,
  input: {
    name: { type: "string", description: "Product name." },
    default_code: { type: "string", description: "Internal reference / SKU." },
    list_price: { type: "number", description: "Sales price." },
    standard_price: { type: "number", description: "Cost price." },
    type: {
      type: "string",
      description: "Product type: 'consu' (Goods — Odoo 18+), 'service' (Service), or 'combo'.",
      enum: ["consu", "service", "combo"],
    },
    barcode: { type: "string", description: "EAN/UPC barcode." },
    description_sale: { type: "string", description: "Sales description shown on quotations and invoices." },
    extra_fields: { type: "object", description: "Optional extra Odoo fields (e.g. is_storable, categ_id, x_*)." },
  },
  required: ["name"],
  async run(input: Record<string, any>, ctx: { credential: OdooCredential }) {
    const values: Record<string, unknown> = {
      ...(input.extra_fields && typeof input.extra_fields === "object" ? input.extra_fields : {}),
      name: requireText(input.name, "name"),
    };
    for (const key of ["default_code", "list_price", "standard_price", "type", "barcode", "description_sale"]) {
      if (input[key] !== undefined) values[key] = input[key];
    }
    const id = await createRecord(ctx.credential, "product.template", values);
    return { created: true, id, url: recordUrl(ctx.credential, "product.template", id) };
  },
});
