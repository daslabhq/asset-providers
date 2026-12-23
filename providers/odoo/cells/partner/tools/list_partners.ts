import { defineTool } from "@daslabhq/integration";
import { clampLimit, m2oName, recordUrl, searchRead, str, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_list_partners",
  description:
    "Search and list contacts/companies (res.partner) in Odoo. Filter by search query (name, email, ref, VAT), companies_only, customers_only, or vendors_only.",
  readOnly: true,
  input: {
    search: { type: "string", description: "Matches name, email, internal reference, or VAT." },
    companies_only: { type: "boolean", description: "Only return company records (is_company = true)." },
    customers_only: { type: "boolean", description: "Only return contacts with customer_rank > 0." },
    vendors_only: { type: "boolean", description: "Only return contacts with supplier_rank > 0." },
    limit: { type: "number", description: "Max records to return (default 25, max 200)." },
    offset: { type: "number", description: "Pagination offset." },
  },
  async run(
    input: {
      search?: string;
      companies_only?: boolean;
      customers_only?: boolean;
      vendors_only?: boolean;
      limit?: number;
      offset?: number;
    },
    ctx: { credential: OdooCredential },
  ) {
    const domain: unknown[] = [["active", "=", true]];
    if (input.companies_only) domain.push(["is_company", "=", true]);
    if (input.customers_only) domain.push(["customer_rank", ">", 0]);
    if (input.vendors_only) domain.push(["supplier_rank", ">", 0]);
    const q = String(input.search ?? "").trim();
    if (q) {
      domain.push("|", "|", "|", ["name", "ilike", q], ["email", "ilike", q], ["ref", "ilike", q], ["vat", "ilike", q]);
    }

    const rows = await searchRead(ctx.credential, "res.partner", domain, {
      fields: ["id", "name", "is_company", "email", "phone", "city", "country_id", "vat", "ref", "parent_id"],
      order: "name asc",
      limit: clampLimit(input.limit, 25, 200),
      offset: input.offset ?? 0,
    });

    return {
      count: rows.length,
      partners: rows.map((r: any) => ({
        id: r.id,
        name: str(r.name),
        is_company: Boolean(r.is_company),
        company: m2oName(r.parent_id) || null,
        email: str(r.email) || null,
        phone: str(r.phone) || null,
        city: str(r.city) || null,
        country: m2oName(r.country_id) || null,
        vat: str(r.vat) || null,
        ref: str(r.ref) || null,
        url: recordUrl(ctx.credential, "res.partner", r.id),
      })),
    };
  },
});
