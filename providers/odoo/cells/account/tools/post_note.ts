import { defineTool } from "@daslabhq/integration";
import { postChatterNote, recordUrl, requireId, requireText, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_post_note",
  description:
    "Post an internal chatter note (Log Note, mail.mt_note — not emailed to external customers) on any mail-enabled Odoo record such as a sales order, invoice, contact, opportunity, purchase order, or task.",
  requiresApproval: true,
  input: {
    model: { type: "string", description: "Technical model name, e.g. 'sale.order', 'account.move', 'crm.lead', 'project.task'." },
    id: { type: "number", description: "Numeric record ID." },
    body: { type: "string", description: "Note text (plain text or simple HTML)." },
    subject: { type: "string", description: "Optional note subject." },
  },
  required: ["model", "id", "body"],
  async run(
    input: { model: string; id: number; body: string; subject?: string },
    ctx: { credential: OdooCredential },
  ) {
    const model = requireText(input.model, "model");
    const id = requireId(input.id, "id");
    const body = requireText(input.body, "body");
    const rawId = await postChatterNote(ctx.credential, model, id, body, input.subject);
    const messageId = Array.isArray(rawId) ? rawId[0] : rawId;
    return { posted: true, model, id, message_id: messageId, url: recordUrl(ctx.credential, model, id) };
  },
});
