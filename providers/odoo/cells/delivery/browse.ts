import { defineBrowse } from "@daslabhq/integration";
import { m2oName, recordUrl, searchRead, str, type OdooCredential } from "../../lib/client";

const CODE_LABEL: Record<string, string> = {
  incoming: "Receipt",
  outgoing: "Delivery",
  internal: "Internal Transfer",
};
const STATE_LABEL: Record<string, string> = {
  draft: "Draft",
  waiting: "Waiting",
  confirmed: "Waiting",
  assigned: "Ready",
  done: "Done",
  cancel: "Cancelled",
};

export default defineBrowse(async ({ search }, ctx: { credential: OdooCredential }) => {
  const q = String(search || "").trim();
  const domain: unknown[] = [];
  if (q) {
    domain.push("|", "|", ["name", "ilike", q], ["origin", "ilike", q], ["partner_id.name", "ilike", q]);
  }

  const rows = await searchRead(ctx.credential, "stock.picking", domain, {
    fields: ["id", "name", "partner_id", "picking_type_code", "state", "origin", "scheduled_date"],
    order: "scheduled_date desc, id desc",
    limit: 50,
  });

  return {
    items: rows.map((r: any) => {
      const name = str(r.name) || `Transfer #${r.id}`;
      const kind = CODE_LABEL[str(r.picking_type_code)] || str(r.picking_type_code);
      const partner = m2oName(r.partner_id);
      const state = STATE_LABEL[str(r.state)] || str(r.state);
      const origin = str(r.origin);
      const scheduled = str(r.scheduled_date).slice(0, 10);
      return {
        id: String(r.id),
        name,
        description: [kind, partner || origin, state].filter(Boolean).join(" · "),
        metadata: {
          name,
          record_id: String(r.id),
          kind,
          partner,
          state,
          origin,
          scheduled,
          url: recordUrl(ctx.credential, "stock.picking", r.id),
        },
      };
    }),
  };
});
