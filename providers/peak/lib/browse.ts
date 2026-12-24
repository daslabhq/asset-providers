/** Browsing one document family, for the asset picker. */
import { defineBrowse } from "@daslabhq/integration";
import { family, formatBaht, isoDate, list, paging, type PeakCredential } from "./client";

export function browseDocuments(documentType: string) {
  return defineBrowse<PeakCredential>(async ({ search, accountId }, ctx) => {
    const doc = family(documentType);
    const { items } = await list(ctx, doc, {
      includeRemainAmount: doc.remainAmount ? 1 : undefined,
      ...paging({ search_text: search }, 50),
    });
    return { items: items.filter((d) => d.code).map((d) => documentItem(d, accountId)) };
  });
}

/** List rows often carry no id, so a document is known by its code, which is only unique within one business. */
function documentItem(d: any, accountId: string) {
  const total = formatBaht(d.netAmount);
  const due = formatBaht(d.remainAmount);
  const issued = isoDate(d.issuedDate);
  return {
    id: withinAccount(d.code, accountId),
    name: d.code,
    description: [d.contactCode, total, d.remainAmount > 0 ? `${due} owed` : "", issued].filter(Boolean).join(" · "),
    metadata: { code: d.code, contact_code: d.contactCode ?? "", issued, total, due, url: d.onlineViewLink ?? "" },
  };
}

/** Two businesses can both have an IV-0001. */
export function withinAccount(code: string, accountId: string): string {
  const account = accountId.split(":").pop();
  return account ? `${account}/${code}` : code;
}
