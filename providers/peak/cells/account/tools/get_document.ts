import { defineTool } from "@daslabhq/integration";
import { DOCUMENT_TYPES, family, get, withoutVerdict, type PeakContext } from "../../../lib/client";

export default defineTool({
  name: "peak_get_document",
  description: "Get one accounting document in full (lines, VAT, totals, payments, journals) by family and either its code or its PEAK id.",
  readOnly: true,
  input: {
    document_type: { type: "string", description: "The document family.", enum: DOCUMENT_TYPES },
    id: { type: "string", description: "The PEAK document id (UUID)." },
    code: { type: "string", description: "The document code, e.g. IVS202308008." },
  },
  required: ["document_type"],
  async run(input: { document_type: string; id?: string; code?: string }, ctx: PeakContext) {
    return { documentType: input.document_type, document: withoutVerdict(await get(ctx, family(input.document_type), input)) };
  },
});
