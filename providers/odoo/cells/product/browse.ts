import { defineBrowse } from "@daslabhq/integration";
import { formatMoney, m2oName, num, recordUrl, searchRead, str, type OdooCredential } from "../../lib/client";

const STOCK_FIELDS = [
  "id",
  "name",
  "default_code",
  "list_price",
  "currency_id",
  "categ_id",
  "qty_available",
  "virtual_available",
];
const BASE_FIELDS = ["id", "name", "default_code", "list_price", "currency_id", "categ_id"];

export default defineBrowse(async ({ search }, ctx: { credential: OdooCredential }) => {
  const q = String(search || "").trim();
  const domain: unknown[] = [["active", "=", true]];
  if (q) {
    domain.push("|", "|", ["name", "ilike", q], ["default_code", "ilike", q], ["barcode", "ilike", q]);
  }

  let hasStock = true;
  let rows: any[];
  try {
    rows = await searchRead(ctx.credential, "product.template", domain, {
      fields: STOCK_FIELDS,
      order: "name asc",
      limit: 50,
    });
  } catch {
    hasStock = false;
    rows = await searchRead(ctx.credential, "product.template", domain, {
      fields: BASE_FIELDS,
      order: "name asc",
      limit: 50,
    });
  }

  return {
    items: rows.map((r: any) => {
      const name = str(r.name) || `Product #${r.id}`;
      const sku = str(r.default_code);
      const price = formatMoney(r.list_price, r.currency_id);
      const qtyOnHand = hasStock ? `${num(r.qty_available)} on hand` : price;
      return {
        id: String(r.id),
        name,
        description: [sku ? `[${sku}]` : "", price, hasStock ? `${num(r.qty_available)} on hand` : ""]
          .filter(Boolean)
          .join(" · "),
        metadata: {
          name,
          record_id: String(r.id),
          sku,
          price,
          qty_on_hand: qtyOnHand,
          category: m2oName(r.categ_id),
          url: recordUrl(ctx.credential, "product.template", r.id),
        },
      };
    }),
  };
});
