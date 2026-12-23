import { defineBrowse } from "@daslabhq/integration";
import { m2oName, recordUrl, searchRead, str, type OdooCredential } from "../../lib/client";

export default defineBrowse(async ({ search }, ctx: { credential: OdooCredential }) => {
  const q = String(search || "").trim();
  const domain: unknown[] = [];
  if (q) {
    domain.push("|", "|", ["name", "ilike", q], ["partner_id.name", "ilike", q], ["team_id.name", "ilike", q]);
  }

  const rows = await searchRead(ctx.credential, "helpdesk.ticket", domain, {
    fields: ["id", "name", "partner_id", "team_id", "stage_id", "priority"],
    order: "priority desc, id desc",
    limit: 50,
  });

  return {
    items: rows.map((r: any) => {
      const name = str(r.name) || `Ticket #${r.id}`;
      const customer = m2oName(r.partner_id);
      const team = m2oName(r.team_id);
      const stage = m2oName(r.stage_id);
      const priority = str(r.priority) || "0";
      return {
        id: String(r.id),
        name,
        description: [stage, customer, team].filter(Boolean).join(" · ") || undefined,
        metadata: {
          name,
          record_id: String(r.id),
          customer,
          team,
          stage,
          priority,
          url: recordUrl(ctx.credential, "helpdesk.ticket", r.id),
        },
      };
    }),
  };
});
