import { defineTool } from "@daslabhq/integration";
import { callMethod, readRecords, recordUrl, requireId, str, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_confirm_sales_order",
  description:
    "Confirm a draft Odoo quotation (sale.order) via action_confirm, then independently read back the order's actual state from Odoo to verify the transition.",
  requiresApproval: true,
  input: {
    id: { type: "number", description: "Numeric sale.order ID to confirm." },
  },
  required: ["id"],
  async run(input: { id: number }, ctx: { credential: OdooCredential }) {
    const id = requireId(input.id, "id");
    await callMethod(ctx.credential, "sale.order", "action_confirm", [id]);
    const [order] = await readRecords(ctx.credential, "sale.order", [id], ["id", "name", "state", "invoice_status"]);
    const state = str(order?.state);
    return {
      confirmed: state === "sale" || state === "done",
      id,
      name: str(order?.name) || null,
      state: state || null,
      invoice_status: str(order?.invoice_status) || null,
      url: recordUrl(ctx.credential, "sale.order", id),
    };
  },
});
