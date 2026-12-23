import { defineTool } from "@daslabhq/integration";
import { clampLimit, m2oId, m2oName, recordUrl, searchRead, str, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_list_deliveries",
  description:
    "List warehouse receipts, outgoing material dispatches/deliveries, and internal stock transfers (stock.picking). Filter by direction (incoming/outgoing/internal), state (draft/waiting/confirmed/assigned/done/cancel), partner_id, or source document (origin). Requires the Inventory app.",
  readOnly: true,
  input: {
    search: { type: "string", description: "Matches transfer reference (WH/OUT/...), source document (S00073), or partner name." },
    direction: {
      type: "string",
      description: "Filter by transfer direction.",
      enum: ["incoming", "outgoing", "internal"],
    },
    state: {
      type: "string",
      description: "Filter by picking state ('assigned' means Ready to dispatch).",
      enum: ["draft", "waiting", "confirmed", "assigned", "done", "cancel"],
    },
    partner_id: { type: "number", description: "Filter by customer or vendor res.partner ID." },
    limit: { type: "number", description: "Max transfers to return (default 25, max 200)." },
    offset: { type: "number", description: "Pagination offset." },
  },
  async run(
    input: { search?: string; direction?: string; state?: string; partner_id?: number; limit?: number; offset?: number },
    ctx: { credential: OdooCredential },
  ) {
    const domain: unknown[] = [];
    if (input.direction) domain.push(["picking_type_code", "=", input.direction]);
    if (input.state) domain.push(["state", "=", input.state]);
    if (input.partner_id) domain.push(["partner_id", "=", Number(input.partner_id)]);
    const q = String(input.search ?? "").trim();
    if (q) {
      domain.push("|", "|", ["name", "ilike", q], ["origin", "ilike", q], ["partner_id.name", "ilike", q]);
    }

    const rows = await searchRead(ctx.credential, "stock.picking", domain, {
      fields: [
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
      ],
      order: "scheduled_date desc, id desc",
      limit: clampLimit(input.limit, 25, 200),
      offset: input.offset ?? 0,
    });

    return {
      count: rows.length,
      deliveries: rows.map((r: any) => ({
        id: r.id,
        name: str(r.name),
        direction: str(r.picking_type_code),
        state: str(r.state),
        partner_id: m2oId(r.partner_id),
        partner: m2oName(r.partner_id) || null,
        origin: str(r.origin) || null,
        from_location: m2oName(r.location_id) || null,
        to_location: m2oName(r.location_dest_id) || null,
        scheduled_date: str(r.scheduled_date) || null,
        date_done: str(r.date_done) || null,
        url: recordUrl(ctx.credential, "stock.picking", r.id),
      })),
    };
  },
});
