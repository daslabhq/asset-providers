import { defineBrowse } from "@daslabhq/integration";
import { list, paging, PRODUCTS, type PeakCredential } from "../../lib/client";
import { withinAccount } from "../../lib/browse";

export default defineBrowse<PeakCredential>(async ({ search, accountId }, ctx) => {
  const { items } = await list(ctx, PRODUCTS, paging({ search_text: search }, 50));
  return {
    items: items.filter((p) => p.id || p.code).map((p) => ({
      id: p.id ?? withinAccount(p.code, accountId),
      name: p.name || p.code,
      description: p.code ?? "",
      metadata: { name: p.name || p.code, code: p.code ?? "", peak_id: p.id ?? "" },
    })),
  };
});
