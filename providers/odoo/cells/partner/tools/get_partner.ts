import { defineTool } from "@daslabhq/integration";
import { m2oId, m2oName, readRecords, recordUrl, requireId, str, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_get_partner",
  description: "Fetch full details for a single Odoo contact or company (res.partner) by numeric ID.",
  readOnly: true,
  input: {
    id: { type: "number", description: "Numeric res.partner ID." },
  },
  required: ["id"],
  async run(input: { id: number }, ctx: { credential: OdooCredential }) {
    const id = requireId(input.id, "id");
    const rows = await readRecords(ctx.credential, "res.partner", [id], [
      "id",
      "name",
      "is_company",
      "parent_id",
      "email",
      "phone",
      "website",
      "street",
      "street2",
      "city",
      "zip",
      "state_id",
      "country_id",
      "vat",
      "ref",
      "comment",
      "lang",
      "tz",
      "active",
    ]);
    const r = rows[0];
    if (!r) throw new Error(`Partner #${id} not found`);
    return {
      partner: {
        id: r.id,
        name: str(r.name),
        is_company: Boolean(r.is_company),
        company_id: m2oId(r.parent_id),
        company: m2oName(r.parent_id) || null,
        email: str(r.email) || null,
        phone: str(r.phone) || null,
        website: str(r.website) || null,
        street: [str(r.street), str(r.street2)].filter(Boolean).join(", ") || null,
        city: str(r.city) || null,
        zip: str(r.zip) || null,
        state: m2oName(r.state_id) || null,
        country: m2oName(r.country_id) || null,
        vat: str(r.vat) || null,
        ref: str(r.ref) || null,
        notes: str(r.comment) || null,
        lang: str(r.lang) || null,
        tz: str(r.tz) || null,
        active: Boolean(r.active),
        url: recordUrl(ctx.credential, "res.partner", r.id),
      },
    };
  },
});
