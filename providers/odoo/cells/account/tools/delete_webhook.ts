import { defineTool } from "@daslabhq/integration";
import {
  callMethod,
  readRecords,
  requireId,
  str,
  writeRecords,
  type OdooCredential,
} from "../../../lib/client";

export default defineTool({
  name: "odoo_delete_webhook",
  description:
    "Disable or permanently delete an Odoo webhook Automated Action (base.automation) by its automation_id.",
  requiresApproval: true,
  input: {
    automation_id: {
      type: "number",
      description: "The base.automation record ID (returned by odoo_list_webhooks or odoo_create_webhook).",
    },
    archive_only: {
      type: "boolean",
      description: "If true, set active=false instead of deleting the rule permanently (default false).",
    },
  },
  required: ["automation_id"],
  async run(input, ctx: { credential: OdooCredential }) {
    const id = requireId(input.automation_id, "automation_id");
    const [existing] = await readRecords(ctx.credential, "base.automation", [id], ["id", "name", "model_name", "active"]);
    if (!existing) throw new Error(`Odoo base.automation #${id} not found.`);

    if (input.archive_only === true) {
      await writeRecords(ctx.credential, "base.automation", [id], { active: false });
      const [after] = await readRecords(ctx.credential, "base.automation", [id], ["id", "active"]);
      return {
        archived: after?.active === false,
        automation_id: id,
        name: str(existing.name),
        model: str(existing.model_name),
        active: Boolean(after?.active),
      };
    }

    await callMethod(ctx.credential, "base.automation", "unlink", [id]);
    return {
      deleted: true,
      automation_id: id,
      name: str(existing.name),
      model: str(existing.model_name),
    };
  },
});
