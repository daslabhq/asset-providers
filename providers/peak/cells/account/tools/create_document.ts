import { defineTool } from "@daslabhq/integration";
import { create, DOCUMENT_TYPES, family, summarizeDocument, type PeakContext } from "../../../lib/client";

export default defineTool({
  name: "peak_create_document",
  description:
    "Create an accounting document. Quotations, invoices, receipts, purchase orders and expenses are saved as drafts unless document.status is 'Approve'; approve a draft later with peak_approve_document. Billing notes and credit notes have no draft state and take effect at once. Read an existing document of the same family first and mirror its fields.",
  requiresApproval: true,
  input: {
    document_type: { type: "string", description: "The document family to create in.", enum: DOCUMENT_TYPES },
    document: {
      type: "object",
      description:
        "One PEAK document, without an envelope. Most families: { issuedDate, dueDate, contactCode or contactId, reference?, taxStatus (0 prices exclude VAT, 1 include it, 2 none), isTaxInvoice (0/1), products: [{ productCode or accountCode, description, quantity, price, vatType (1 none, 2 0%, 3 7%) }], status? }. Billing notes: { issuedDate, dueDate, contactCode, transactions: [{ code, amount }] }. Credit notes: { transactionType, transactionCode, reasonType, reasonDescription, goodsReturn, transactions, creditNotePayment }. Dates are yyyyMMdd.",
    },
  },
  required: ["document_type", "document"],
  async run(input: { document_type: string; document: Record<string, unknown> }, ctx: PeakContext) {
    const doc = family(input.document_type);
    if (!input.document || typeof input.document !== "object" || Array.isArray(input.document)) {
      throw new Error("document must be one PEAK document object");
    }
    // PEAK approves a document that names no status, which posts it to the books.
    const document = doc.drafts ? { status: "Draft", ...input.document } : input.document;
    const created = await create(ctx, doc, document, { getResult: 1 });
    return { created: true, documentType: input.document_type, ...summarizeDocument(created) };
  },
});
