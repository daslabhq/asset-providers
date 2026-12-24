import { defineTool } from "@daslabhq/integration";
import { DOCUMENT_TYPES, family, get, summarizeDocument, transition, type PeakContext } from "../../../lib/client";

export default defineTool({
  name: "peak_void_document",
  description:
    "Void a document. It stays in PEAK marked voided and cannot be restored. PEAK refuses when the period is locked or when other documents refer to it (a receipt against an invoice, say): void those first.",
  requiresApproval: true,
  input: {
    document_type: { type: "string", description: "The document family.", enum: DOCUMENT_TYPES },
    id: { type: "string", description: "The PEAK document id (UUID)." },
    code: { type: "string", description: "The document code, e.g. IVS202308008." },
  },
  required: ["document_type"],
  async run(input: { document_type: string; id?: string; code?: string }, ctx: PeakContext) {
    const doc = family(input.document_type);
    await transition(ctx, doc, "void", input);
    // The void went through; a failed read-back must not report it as failed.
    const after = await get(ctx, doc, input).catch(() => null);
    return { accepted: true, action: "void", documentType: input.document_type, document: after && { ...summarizeDocument(after), isVoid: after.isVoid } };
  },
});
