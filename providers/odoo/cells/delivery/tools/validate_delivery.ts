import { defineTool } from "@daslabhq/integration";
import { callMethod, readRecords, recordUrl, requireId, str, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_validate_delivery",
  description:
    "Validate a stock transfer / delivery (stock.picking) via button_validate, then independently read back the actual state and completion timestamp from Odoo.",
  requiresApproval: true,
  input: {
    id: { type: "number", description: "Numeric stock.picking ID to validate." },
  },
  required: ["id"],
  async run(input: { id: number }, ctx: { credential: OdooCredential }) {
    const id = requireId(input.id, "id");
    const result = await callMethod(ctx.credential, "stock.picking", "button_validate", [id]);
    const [picking] = await readRecords(ctx.credential, "stock.picking", [id], ["id", "name", "state", "date_done"]);
    const state = str(picking?.state);
    return {
      validated: state === "done",
      id,
      name: str(picking?.name) || null,
      state: state || null,
      date_done: str(picking?.date_done) || null,
      result,
      url: recordUrl(ctx.credential, "stock.picking", id),
    };
  },
});
