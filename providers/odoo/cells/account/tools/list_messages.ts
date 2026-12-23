import { defineTool } from "@daslabhq/integration";
import { clampLimit, m2oName, requireId, requireText, searchRead, str, stripHtml, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_list_messages",
  description:
    "Read chatter messages, internal notes, emails, and field-tracking updates (mail.message) on any Odoo record — essential for checking what technicians, salespeople, or customers last reported.",
  readOnly: true,
  input: {
    model: { type: "string", description: "Technical model name, e.g. 'crm.lead', 'sale.order', 'project.task', 'helpdesk.ticket'." },
    id: { type: "number", description: "Numeric record ID." },
    include_tracking: {
      type: "boolean",
      description: "Include automated field-change notifications (default true). Set false for human comments/emails only.",
    },
    limit: { type: "number", description: "Max messages to return, newest first (default 20, max 100)." },
  },
  required: ["model", "id"],
  async run(
    input: { model: string; id: number; include_tracking?: boolean; limit?: number },
    ctx: { credential: OdooCredential },
  ) {
    const model = requireText(input.model, "model");
    const id = requireId(input.id, "id");
    const domain: unknown[] = [
      ["model", "=", model],
      ["res_id", "=", id],
    ];
    if (input.include_tracking === false) {
      domain.push(["message_type", "in", ["comment", "email", "email_outgoing"]]);
    }

    const rows = await searchRead(ctx.credential, "mail.message", domain, {
      fields: ["id", "date", "author_id", "email_from", "message_type", "subtype_id", "subject", "body"],
      order: "date desc, id desc",
      limit: clampLimit(input.limit, 20, 100),
    });

    return {
      model,
      record_id: id,
      count: rows.length,
      messages: rows.map((r: any) => ({
        id: r.id,
        date: str(r.date),
        author: m2oName(r.author_id) || str(r.email_from) || null,
        type: str(r.message_type),
        subtype: m2oName(r.subtype_id) || null,
        subject: str(r.subject) || null,
        body: stripHtml(r.body),
      })),
    };
  },
});
