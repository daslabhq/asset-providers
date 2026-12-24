import { defineBrowse } from "@daslabhq/integration";
import { CONTACTS, list, paging, type PeakCredential } from "../../lib/client";

export default defineBrowse<PeakCredential>(async ({ search }, ctx) => {
  const { items } = await list(ctx, CONTACTS, paging({ search_text: search }, 50));
  return { items: items.filter((c) => c.id || c.code).map(contactItem) };
});

function contactItem(c: any) {
  const name = c.name || [c.contactFirstName, c.contactLastName].filter(Boolean).join(" ") || c.code || `Tax ID ${c.taxNumber}`;
  const location = [c.district, c.province].filter(Boolean).join(", ");
  return {
    id: c.id ?? c.code,
    name,
    description: [c.code, c.taxNumber, location].filter(Boolean).join(" · "),
    metadata: { name, code: c.code ?? "", peak_id: c.id ?? "", tax_number: c.taxNumber ?? "", email: c.email ?? "", location },
  };
}
