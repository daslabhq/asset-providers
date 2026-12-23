import { defineTool } from "@daslabhq/integration";
import { clampLimit, formatMoney, m2oName, num, recordUrl, searchRead, str, type OdooCredential } from "../../../lib/client";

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
  "qty_available",
  "virtual_available",
];
const BASE_FIELDS = ["id", "name", "default_code", "barcode", "type", "list_price", "standard_price", "currency_id", "categ_id"];

export default defineTool({
  name: "odoo_list_products",
  description:
    "Search and list products (product.template) with SKU, price, cost, category, and (when Inventory is installed) on-hand and forecasted quantities.",
  readOnly: true,
  input: {
    search: { type: "string", description: "Matches product name, SKU (default_code), or barcode." },
    sale_ok: { type: "boolean", description: "Filter to sellable products." },
    purchase_ok: { type: "boolean", description: "Filter to purchasable products." },
    limit: { type: "number", description: "Max products to return (default 25, max 200)." },
    offset: { type: "number", description: "Pagination offset." },
  },
  async run(
    input: { search?: string; sale_ok?: boolean; purchase_ok?: boolean; limit?: number; offset?: number },
    ctx: { credential: OdooCredential },
  ) {
    const domain: unknown[] = [["active", "=", true]];
    if (input.sale_ok) domain.push(["sale_ok", "=", true]);
    if (input.purchase_ok) domain.push(["purchase_ok", "=", true]);
    const q = String(input.search ?? "").trim();
    if (q) {
      domain.push("|", "|", ["name", "ilike", q], ["default_code", "ilike", q], ["barcode", "ilike", q]);
    }

    let hasStock = true;
    let rows: any[];
    try {
      rows = await searchRead(ctx.credential, "product.template", domain, {
        fields: STOCK_FIELDS,
        order: "name asc",
        limit: clampLimit(input.limit, 25, 200),
        offset: input.offset ?? 0,
      });
    } catch {
      hasStock = false;
      rows = await searchRead(ctx.credential, "product.template", domain, {
        fields: BASE_FIELDS,
        order: "name asc",
        limit: clampLimit(input.limit, 25, 200),
        offset: input.offset ?? 0,
      });
    }

    return {
      count: rows.length,
      products: rows.map((r: any) => ({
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
        ...(hasStock
          ? {
              qty_available: num(r.qty_available),
              virtual_available: num(r.virtual_available),
            }
          : {}),
        url: recordUrl(ctx.credential, "product.template", r.id),
      })),
    };
  },
});
