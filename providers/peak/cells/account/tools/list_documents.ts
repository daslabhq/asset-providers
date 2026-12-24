import { defineTool } from "@daslabhq/integration";
import { DOCUMENT_TYPES, family, list, paging, peakDate, summarizeDocument, type PeakContext } from "../../../lib/client";

export default defineTool({
  name: "peak_list_documents",
  description:
    "List accounting documents of one family: quotations, invoices, receipts, billing notes, credit notes, purchase orders, expenses, and the billing and credit notes received from suppliers. Covers the current calendar year unless dates are given. Rows are addressed by code; what is still owed comes only for invoices and expenses.",
  readOnly: true,
  input: {
    document_type: { type: "string", description: "Which document family to list.", enum: DOCUMENT_TYPES },
    date_start: { type: "string", description: "Earliest issue date, yyyyMMdd. Default: 1 January this year." },
    date_end: { type: "string", description: "Latest issue date, yyyyMMdd. Default: 31 December this year." },
    status: {
      type: "number",
      description:
        "Status filter; the numbers differ by family. Invoices and expenses: 1 draft, 2 awaiting approval, 3 waiting for payment, 4 overdue, 5 paid, 6 awaiting receipt, 7 receipt received, 8 voided. Billing and credit notes: the same 1 to 5, 6 awaiting tax invoice, 7 tax invoice received, 8 voided, 9 e-Tax invoice issued, 10 awaiting receipt, 11 receipt received. Quotations and purchase orders: 1 draft, 2 awaiting approval, 3 outstanding, 4 expired, 5 accepted, 6 approved, 7 voided, 8 completed. Receipts: 1 draft, 2 awaiting approval, 3 approved, 4 voided.",
    },
    include_remain_amount: { type: "boolean", description: "Invoices and expenses only: include what is still owed (default true)." },
    search_text: { type: "string", description: "Free-text search over the documents." },
    page: { type: "number", description: "Page number (default 1)." },
    limit: { type: "number", description: "Documents per page (default 20, max 100)." },
  },
  required: ["document_type"],
  async run(
    input: {
      document_type: string;
      date_start?: string;
      date_end?: string;
      status?: number;
      include_remain_amount?: boolean;
      search_text?: string;
      page?: number;
      limit?: number;
    },
    ctx: PeakContext,
  ) {
    const doc = family(input.document_type);
    const { total, items } = await list(ctx, doc, {
      dateStart: peakDate(input.date_start, "date_start"),
      dateEnd: peakDate(input.date_end, "date_end"),
      status: input.status,
      includeRemainAmount: doc.remainAmount && input.include_remain_amount !== false ? 1 : undefined,
      ...paging(input),
    });
    return { documentType: input.document_type, total, count: items.length, documents: items.map(summarizeDocument) };
  },
});
