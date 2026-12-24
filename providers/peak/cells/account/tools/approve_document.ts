import { defineTool } from "@daslabhq/integration";
import { DRAFTABLE_TYPES, family, get, summarizeDocument, transition, type PeakContext } from "../../../lib/client";

export default defineTool({
  name: "peak_approve_document",
  description:
    "Approve a draft quotation, invoice, receipt, purchase order or expense, which posts it to the books, then read it back.",
  requiresApproval: true,
  input: {
    document_type: { type: "string", description: "The document family.", enum: DRAFTABLE_TYPES },
    id: { type: "string", description: "The PEAK document id (UUID)." },
    code: { type: "string", description: "The document code, e.g. IVS202308008." },
  },
  required: ["document_type"],
  async run(input: { document_type: string; id?: string; code?: string }, ctx: PeakContext) {
    const doc = family(input.document_type);
    if (!doc.drafts) throw new Error(`${input.document_type} have no draft state to approve`);
    await transition(ctx, doc, "approve", input);
    // The approve went through; a failed read-back must not report it as failed.
    const after = await get(ctx, doc, input).catch(() => null);
    return { accepted: true, action: "approve", documentType: input.document_type, document: after && { ...summarizeDocument(after), isVoid: after.isVoid } };
  },
});
