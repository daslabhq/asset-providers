import { defineTool } from "@daslabhq/integration";
import { callMethod, requireText, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_call_method",
  description:
    "Invoke a public workflow or action method on an Odoo model (e.g. action_confirm on sale.order, action_post on account.move, button_confirm on purchase.order, button_validate on stock.picking). Private methods starting with '_' are blocked.",
  requiresApproval: true,
  input: {
    model: { type: "string", description: "Technical model name, e.g. 'purchase.order' or 'stock.picking'." },
    method: { type: "string", description: "Public ORM method name, e.g. 'button_confirm' or 'action_cancel'." },
    ids: {
      type: "array",
      description: "Numeric record IDs to invoke the method on.",
      items: { type: "number" },
    },
    kwargs: { type: "object", description: "Optional keyword arguments passed to the method." },
  },
  required: ["model", "method"],
  async run(
    input: { model: string; method: string; ids?: number[]; kwargs?: Record<string, unknown> },
    ctx: { credential: OdooCredential },
  ) {
    const model = requireText(input.model, "model");
    const method = requireText(input.method, "method");
    const ids = (input.ids ?? []).map((n) => Number(n)).filter((n) => Number.isInteger(n) && n > 0);
    const result = await callMethod(ctx.credential, model, method, ids, input.kwargs ?? {});
    return { ok: true, model, method, ids, result };
  },
});
