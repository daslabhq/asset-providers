/** Browsing one document family, for the asset picker. */
import { defineBrowse } from "@daslabhq/integration";
import { family, formatBaht, isoDate, list, paging, type PeakCredential } from "./client";

export function browseDocuments(documentType: string) {
  return defineBrowse<PeakCredential>(async ({ search }, ctx) => {
    const doc = family(documentType);
    const { items } = await list(ctx, doc, {
      includeRemainAmount: doc.remainAmount ? 1 : undefined,
      ...paging({ search_text: search }, 50),
    });
    return { items: items.filter((d) => d.code).map(documentItem) };
  });
}

/** List rows often carry no id, so a document is known by its code. */
function documentItem(d: any) {
  const total = formatBaht(d.netAmount);
  const due = formatBaht(d.remainAmount);
  const issued = isoDate(d.issuedDate);
  return {
    id: d.code,
    name: d.code,
    description: [d.contactCode, total, d.remainAmount > 0 ? `${due} owed` : "", issued].filter(Boolean).join(" · "),
    metadata: { code: d.code, contact_code: d.contactCode ?? "", issued, total, due, url: d.onlineViewLink ?? "" },
  };
}
