import { defineBrowse } from "@daslabhq/integration";
import { m2oName, recordUrl, searchRead, str, type OdooCredential } from "../../lib/client";

export default defineBrowse(async ({ search }, ctx: { credential: OdooCredential }) => {
  const q = String(search || "").trim();
  const domain: unknown[] = [["active", "=", true]];
  if (q) {
    domain.push("|", "|", ["name", "ilike", q], ["email", "ilike", q], ["ref", "ilike", q]);
  }

  const rows = await searchRead(ctx.credential, "res.partner", domain, {
    fields: ["id", "name", "is_company", "email", "phone", "city", "country_id", "parent_id"],
    order: "is_company desc, name asc",
    limit: 50,
  });

  return {
    items: rows.map((r: any) => {
      const name = str(r.name) || `Partner #${r.id}`;
      const kind = r.is_company ? "Company" : m2oName(r.parent_id) || "Individual";
      const location = [str(r.city), m2oName(r.country_id)].filter(Boolean).join(", ");
      const email = str(r.email);
      return {
        id: String(r.id),
        name,
        description: [kind, email || location].filter(Boolean).join(" · ") || undefined,
        metadata: {
          name,
          record_id: String(r.id),
          kind,
          email,
          phone: str(r.phone),
          location,
          url: recordUrl(ctx.credential, "res.partner", r.id),
        },
      };
    }),
  };
});
