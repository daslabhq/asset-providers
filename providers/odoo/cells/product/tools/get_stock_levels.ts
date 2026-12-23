import { defineTool } from "@daslabhq/integration";
import { clampLimit, m2oId, m2oName, num, searchRead, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_get_stock_levels",
  description:
    "Read on-hand and reserved inventory quantities per internal warehouse location (stock.quant). Filter by product_id (product.product variant), product_template_id, or location_id. Requires the Inventory (stock) app.",
  readOnly: true,
  input: {
    product_id: { type: "number", description: "Optional product.product (variant) ID." },
    product_template_id: { type: "number", description: "Optional product.template ID." },
    location_id: { type: "number", description: "Optional stock.location ID." },
    limit: { type: "number", description: "Max stock quants to return (default 50, max 200)." },
  },
  async run(
    input: { product_id?: number; product_template_id?: number; location_id?: number; limit?: number },
    ctx: { credential: OdooCredential },
  ) {
    const domain: unknown[] = [["location_id.usage", "=", "internal"]];
    if (input.product_id) domain.push(["product_id", "=", Number(input.product_id)]);
    if (input.product_template_id) domain.push(["product_tmpl_id", "=", Number(input.product_template_id)]);
    if (input.location_id) domain.push(["location_id", "=", Number(input.location_id)]);

    const rows = await searchRead(ctx.credential, "stock.quant", domain, {
      fields: ["id", "product_id", "location_id", "lot_id", "quantity", "reserved_quantity", "available_quantity"],
      order: "quantity desc",
      limit: clampLimit(input.limit, 50, 200),
    });

    return {
      count: rows.length,
      quants: rows.map((r: any) => ({
        id: r.id,
        product_id: m2oId(r.product_id),
        product: m2oName(r.product_id),
        location_id: m2oId(r.location_id),
        location: m2oName(r.location_id),
        lot: m2oName(r.lot_id) || null,
        quantity: num(r.quantity),
        reserved: num(r.reserved_quantity),
        available: num(r.available_quantity ?? num(r.quantity) - num(r.reserved_quantity)),
      })),
    };
  },
});
