import { defineTool } from "@daslabhq/integration";
import { callMethod, readRecords, recordUrl, requireId, str, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_confirm_purchase_order",
  description:
    "Confirm a draft Odoo Request for Quotation (purchase.order) via button_confirm, then independently read back the order's actual state from Odoo.",
  requiresApproval: true,
  input: {
    id: { type: "number", description: "Numeric purchase.order ID to confirm." },
  },
  required: ["id"],
  async run(input: { id: number }, ctx: { credential: OdooCredential }) {
    const id = requireId(input.id, "id");
    await callMethod(ctx.credential, "purchase.order", "button_confirm", [id]);
    const [po] = await readRecords(ctx.credential, "purchase.order", [id], ["id", "name", "state"]);
    const state = str(po?.state);
    return {
      confirmed: state === "purchase" || state === "done",
      id,
      name: str(po?.name) || null,
      state: state || null,
      url: recordUrl(ctx.credential, "purchase.order", id),
    };
  },
});
