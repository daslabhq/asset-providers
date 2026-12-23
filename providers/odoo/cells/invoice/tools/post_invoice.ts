import { defineTool } from "@daslabhq/integration";
import { callMethod, num, readRecords, recordUrl, requireId, str, type OdooCredential } from "../../../lib/client";

export default defineTool({
  name: "odoo_post_invoice",
  description:
    "Post (validate) a draft Odoo invoice or vendor bill via action_post, then independently read back the actual posted state and assigned sequence number from Odoo.",
  requiresApproval: true,
  input: {
    id: { type: "number", description: "Numeric account.move ID to post." },
  },
  required: ["id"],
  async run(input: { id: number }, ctx: { credential: OdooCredential }) {
    const id = requireId(input.id, "id");
    await callMethod(ctx.credential, "account.move", "action_post", [id]);
    const [inv] = await readRecords(ctx.credential, "account.move", [id], [
      "id",
      "name",
      "state",
      "payment_state",
      "amount_residual",
    ]);
    const state = str(inv?.state);
    return {
      posted: state === "posted",
      id,
      name: str(inv?.name) || null,
      state: state || null,
      payment_state: str(inv?.payment_state) || null,
      amount_residual: num(inv?.amount_residual),
      url: recordUrl(ctx.credential, "account.move", id),
    };
  },
});
