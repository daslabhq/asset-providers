import { defineTool } from "@daslabhq/integration";
import { formatMoney, m2oName, num, readRecords, recordUrl, requireId, str, type OdooCredential } from "../../../lib/client";

const STOCK_FIELDS = [
  "id",
  "name",
  "default_code",
  "barcode",
  "type",
  "list_price",
  "standard_price",
  "currency_id",
  "categ_id",
  "sale_ok",
  "purchase_ok",
  "description_sale",
  "qty_available",
  "virtual_available",
  "product_variant_ids",
];
const BASE_FIELDS = [
  "id",
  "name",
  "default_code",
  "barcode",
  "type",
  "list_price",
  "standard_price",
  "currency_id",
  "categ_id",
  "sale_ok",
  "purchase_ok",
  "description_sale",
  "product_variant_ids",
];

export default defineTool({
  name: "odoo_get_product",
  description:
    "Fetch full details of a product template (product.template) by numeric ID, including variant IDs (used on sales order lines) and stock levels.",
  readOnly: true,
  input: {
    id: { type: "number", description: "Numeric product.template ID." },
  },
  required: ["id"],
  async run(input: { id: number }, ctx: { credential: OdooCredential }) {
    const id = requireId(input.id, "id");
    let hasStock = true;
    let rows: any[];
    try {
      rows = await readRecords(ctx.credential, "product.template", [id], STOCK_FIELDS);
    } catch {
      hasStock = false;
      rows = await readRecords(ctx.credential, "product.template", [id], BASE_FIELDS);
    }
    const r = rows[0];
    if (!r) throw new Error(`Product #${id} not found`);

    return {
      product: {
        id: r.id,
        name: str(r.name),
        sku: str(r.default_code) || null,
        barcode: str(r.barcode) || null,
        type: str(r.type) || null,
        list_price: num(r.list_price),
        cost: num(r.standard_price),
        currency: m2oName(r.currency_id) || null,
        price_formatted: formatMoney(r.list_price, r.currency_id),
        category: m2oName(r.categ_id) || null,
        sale_ok: Boolean(r.sale_ok),
        purchase_ok: Boolean(r.purchase_ok),
        description_sale: str(r.description_sale) || null,
        variant_ids: Array.isArray(r.product_variant_ids) ? r.product_variant_ids : [],
        ...(hasStock
          ? {
              qty_available: num(r.qty_available),
              virtual_available: num(r.virtual_available),
            }
          : {}),
        url: recordUrl(ctx.credential, "product.template", r.id),
      },
    };
  },
});
