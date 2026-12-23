import { defineTool } from "@daslabhq/integration";
import { createRecord, recordUrl, requireText, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_create_partner",
  description: "Create a new contact or company (res.partner) in Odoo.",
  requiresApproval: true,
  input: {
    name: { type: "string", description: "Contact or company name." },
    is_company: { type: "boolean", description: "True for a company, false for an individual (default false)." },
    email: { type: "string", description: "Email address." },
    phone: { type: "string", description: "Phone number." },
    street: { type: "string", description: "Street address." },
    city: { type: "string", description: "City." },
    zip: { type: "string", description: "Postal code." },
    vat: { type: "string", description: "Tax ID / VAT number." },
    ref: { type: "string", description: "Internal reference / customer code." },
    parent_id: { type: "number", description: "Parent company res.partner ID (for individual contacts)." },
    extra_fields: { type: "object", description: "Optional extra Odoo fields (including custom x_* fields)." },
  },
  required: ["name"],
  async run(input: Record<string, any>, ctx: { credential: OdooCredential }) {
    const values: Record<string, unknown> = {
      ...(input.extra_fields && typeof input.extra_fields === "object" ? input.extra_fields : {}),
      name: requireText(input.name, "name"),
    };
    for (const key of ["is_company", "email", "phone", "street", "city", "zip", "vat", "ref", "parent_id"]) {
      if (input[key] !== undefined) values[key] = input[key];
    }
    const id = await createRecord(ctx.credential, "res.partner", values);
    return { created: true, id, url: recordUrl(ctx.credential, "res.partner", id) };
  },
});
