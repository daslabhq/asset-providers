import { defineTool } from "@daslabhq/integration";
import { clampLimit, m2oId, m2oName, num, recordUrl, requireText, searchRead, str, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_lookup_serial",
  description:
    "Trace a serial or lot number (stock.lot) across Odoo Inventory — returns matching equipment/lots, current quantities, and recent warehouse/customer transfer history (stock.move.line). Ideal for warranty checks, equipment service, and field-service traceability.",
  readOnly: true,
  input: {
    serial: { type: "string", description: "Serial or lot number (exact or partial match)." },
    limit: { type: "number", description: "Max matching lots to return (default 10, max 50)." },
  },
  required: ["serial"],
  async run(input: { serial: string; limit?: number }, ctx: { credential: OdooCredential }) {
    const serial = requireText(input.serial, "serial");
    const lots = await searchRead(ctx.credential, "stock.lot", [["name", "ilike", serial]], {
      fields: ["id", "name", "ref", "product_id", "product_qty", "create_date"],
      order: "id desc",
      limit: clampLimit(input.limit, 10, 50),
    });

    const lotIds = lots.map((l: any) => l.id);
    const moves = lotIds.length
      ? await searchRead(ctx.credential, "stock.move.line", [["lot_id", "in", lotIds]], {
          fields: ["id", "date", "lot_id", "picking_id", "product_id", "quantity", "location_id", "location_dest_id", "state"],
          order: "date desc, id desc",
          limit: 50,
        }).catch(() => [])
      : [];

    const movesByLot = new Map<number, any[]>();
    for (const m of moves) {
      const lid = m2oId(m.lot_id);
      if (!lid) continue;
      if (!movesByLot.has(lid)) movesByLot.set(lid, []);
      movesByLot.get(lid)!.push({
        id: m.id,
        date: str(m.date),
        picking: m2oName(m.picking_id) || null,
        state: str(m.state),
        quantity: num(m.quantity),
        from_location: m2oName(m.location_id) || null,
        to_location: m2oName(m.location_dest_id) || null,
      });
    }

    return {
      count: lots.length,
      lots: lots.map((l: any) => ({
        id: l.id,
        serial: str(l.name),
        ref: str(l.ref) || null,
        product_id: m2oId(l.product_id),
        product: m2oName(l.product_id) || null,
        qty_on_hand: num(l.product_qty),
        created_at: str(l.create_date) || null,
        transfers: movesByLot.get(l.id) ?? [],
        url: recordUrl(ctx.credential, "stock.lot", l.id),
      })),
    };
  },
});
