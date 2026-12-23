import { defineTool } from "@daslabhq/integration";
import { m2oId, m2oName, num, readRecords, recordUrl, requireId, str, type OdooCredential } from "../../../lib/client";

const STATE_LABEL: Record<string, string> = {
  draft: "Draft",
  waiting: "Waiting",
  confirmed: "Waiting",
  assigned: "Ready",
  done: "Done",
  cancel: "Cancelled",
};

export default defineTool({
  name: "odoo_get_delivery",
  description:
    "Fetch full details of a stock transfer / delivery (stock.picking) by ID, including detailed move lines with quantities, locations, and assigned lot/serial numbers.",
  readOnly: true,
  input: {
    id: { type: "number", description: "Numeric stock.picking ID." },
  },
  required: ["id"],
  async run(input: { id: number }, ctx: { credential: OdooCredential }) {
    const id = requireId(input.id, "id");
    const rows = await readRecords(ctx.credential, "stock.picking", [id], [
      "id",
      "name",
      "partner_id",
      "picking_type_code",
      "state",
      "origin",
      "scheduled_date",
      "date_done",
      "location_id",
      "location_dest_id",
      "note",
      "move_line_ids",
    ]);
    const p = rows[0];
    if (!p) throw new Error(`Delivery #${id} not found`);

    const lineIds: number[] = Array.isArray(p.move_line_ids) ? p.move_line_ids : [];
    const lines = lineIds.length
      ? await readRecords(ctx.credential, "stock.move.line", lineIds, [
          "id",
          "product_id",
          "lot_id",
          "lot_name",
          "quantity",
          "location_id",
          "location_dest_id",
        ])
      : [];

    return {
      delivery: {
        id: p.id,
        name: str(p.name),
        direction: str(p.picking_type_code),
        state: str(p.state),
        state_label: STATE_LABEL[str(p.state)] || str(p.state),
        partner_id: m2oId(p.partner_id),
        partner: m2oName(p.partner_id) || null,
        origin: str(p.origin) || null,
        from_location: m2oName(p.location_id) || null,
        to_location: m2oName(p.location_dest_id) || null,
        scheduled_date: str(p.scheduled_date) || null,
        date_done: str(p.date_done) || null,
        note: str(p.note) || null,
        move_lines: lines.map((l: any) => ({
          id: l.id,
          product_id: m2oId(l.product_id),
          product: m2oName(l.product_id) || null,
          lot_id: m2oId(l.lot_id),
          lot: m2oName(l.lot_id) || str(l.lot_name) || null,
          quantity: num(l.quantity),
          from_location: m2oName(l.location_id) || null,
          to_location: m2oName(l.location_dest_id) || null,
        })),
        url: recordUrl(ctx.credential, "stock.picking", p.id),
      },
    };
  },
});
