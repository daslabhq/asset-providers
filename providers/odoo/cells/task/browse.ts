import { defineBrowse } from "@daslabhq/integration";
import { m2oName, recordUrl, searchRead, str, type OdooCredential } from "../../lib/client";

export default defineBrowse(async ({ search }, ctx: { credential: OdooCredential }) => {
  const q = String(search || "").trim();
  const domain: unknown[] = [["active", "=", true]];
  if (q) {
    domain.push("|", ["name", "ilike", q], ["project_id.name", "ilike", q]);
  }

  const rows = await searchRead(ctx.credential, "project.task", domain, {
    fields: ["id", "name", "project_id", "stage_id", "date_deadline", "priority"],
    order: "priority desc, date_deadline asc, id desc",
    limit: 50,
  });

  return {
    items: rows.map((r: any) => {
      const name = str(r.name) || `Task #${r.id}`;
      const project = m2oName(r.project_id);
      const stage = m2oName(r.stage_id);
      const deadline = str(r.date_deadline).slice(0, 10);
      return {
        id: String(r.id),
        name,
        description: [project, stage, deadline ? `Due ${deadline}` : ""].filter(Boolean).join(" · ") || undefined,
        metadata: {
          name,
          record_id: String(r.id),
          project,
          stage,
          deadline,
          url: recordUrl(ctx.credential, "project.task", r.id),
        },
      };
    }),
  };
});
