import { defineBrowse } from "@daslabhq/integration";
import { CONTACTS, list, paging, type PeakCredential } from "../../lib/client";
import { withinAccount } from "../../lib/browse";

export default defineBrowse<PeakCredential>(async ({ search, accountId }, ctx) => {
  const { items } = await list(ctx, CONTACTS, paging({ search_text: search }, 50));
  return { items: items.filter((c) => c.id || c.code).map((c) => contactItem(c, accountId)) };
});

function contactItem(c: any, accountId: string) {
  const name = c.name || [c.contactFirstName, c.contactLastName].filter(Boolean).join(" ") || c.code || `Tax ID ${c.taxNumber}`;
  const location = [c.district, c.province].filter(Boolean).join(", ");
  return {
    id: c.id ?? withinAccount(c.code, accountId),
    name,
    description: [c.code, c.taxNumber, location].filter(Boolean).join(" · "),
    metadata: { name, code: c.code ?? "", peak_id: c.id ?? "", tax_number: c.taxNumber ?? "", email: c.email ?? "", location },
  };
}
